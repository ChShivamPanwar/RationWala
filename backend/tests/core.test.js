import assert from 'node:assert/strict';
import test from 'node:test';
import { authorize, optionalProtect, protect } from '../src/middleware/authMiddleware.js';
import { apiNotFound, errorHandler, validateObjectId } from '../src/middleware/errorMiddleware.js';
import Order from '../src/models/Order.js';
import Product from '../src/models/Product.js';
import Shop from '../src/models/Shop.js';
import User from '../src/models/User.js';
import {
  buildGeoPoint,
  estimateEtaMinutes,
  extractLatLng,
  haversineKm,
  parseCoords,
} from '../src/utils/geo.js';
import { normalizeImageUrl } from '../src/utils/imageUrl.js';
import { isEmailConfigured, maskEmail } from '../src/utils/mailer.js';

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('geo utilities parse, convert GeoJSON, and calculate distance/ETA accurately', () => {
  assert.deepEqual(parseCoords('26.9124', '75.7873'), { lat: 26.9124, lng: 75.7873 });
  assert.equal(parseCoords('', '75.7873'), null);
  assert.equal(parseCoords(91, 75), null);
  assert.equal(parseCoords(26, 181), null);

  const point = buildGeoPoint(26.9124, 75.7873);
  assert.deepEqual(point, { type: 'Point', coordinates: [75.7873, 26.9124] });
  assert.deepEqual(extractLatLng(point), { lat: 26.9124, lng: 75.7873 });
  assert.equal(extractLatLng({ coordinates: [75.78] }), null);

  assert.equal(haversineKm(26.9124, 75.7873, 26.9124, 75.7873), 0);
  const km = haversineKm(26.9124, 75.7873, 26.9524, 75.7873);
  assert.ok(km > 4.4 && km < 4.5);

  assert.equal(estimateEtaMinutes(0), 3);
  assert.equal(estimateEtaMinutes(-1), null);
  assert.ok(estimateEtaMinutes(10) >= 35);
});

test('imageUrl normalizes Google Drive share links cleanly', () => {
  assert.equal(normalizeImageUrl(''), '');
  assert.equal(
    normalizeImageUrl('https://drive.google.com/file/d/abc123XYZ/view?usp=sharing'),
    'https://lh3.googleusercontent.com/d/abc123XYZ'
  );
  assert.equal(
    normalizeImageUrl('https://drive.google.com/open?id=xyz987'),
    'https://lh3.googleusercontent.com/d/xyz987'
  );
  assert.equal(
    normalizeImageUrl('  https://res.cloudinary.com/demo/image/upload/sample.jpg  '),
    'https://res.cloudinary.com/demo/image/upload/sample.jpg'
  );
});

test('mailer helpers mask addresses and detect configured providers', () => {
  assert.equal(maskEmail('shivam@example.com'), 'sh***@example.com');
  assert.equal(maskEmail('a@b.com'), 'a***@b.com');
  assert.equal(maskEmail('invalid'), '***');

  const keys = ['BREVO_API_KEY', 'RESEND_API_KEY', 'EMAIL_WEBHOOK_URL', 'SMTP_USER', 'SMTP_PASS'];
  const saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));

  try {
    for (const k of keys) delete process.env[k];
    assert.equal(isEmailConfigured(), false);

    process.env.BREVO_API_KEY = 'test-key';
    assert.equal(isEmailConfigured(), true);
  } finally {
    for (const k of keys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
});

test('errorMiddleware handles ObjectId validation, 404s, CastErrors, and production stacks', () => {
  const mw = validateObjectId('shopId');

  const badRes = createMockRes();
  let nextCalled = false;
  mw({ params: { shopId: 'not-an-id' } }, badRes, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(badRes.statusCode, 400);
  assert.deepEqual(badRes.body, { message: 'Invalid shopId format' });

  const goodRes = createMockRes();
  mw({ params: { shopId: '507f1f77bcf86cd799439011' } }, goodRes, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);

  const notFoundRes = createMockRes();
  apiNotFound({}, notFoundRes);
  assert.equal(notFoundRes.statusCode, 404);

  const castRes = createMockRes();
  const castErr = new Error('Cast failed');
  castErr.name = 'CastError';
  errorHandler(castErr, {}, castRes, () => {});
  assert.equal(castRes.statusCode, 400);

  const prevEnv = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = 'production';
    const prodRes = createMockRes();
    const boom = new Error('Sensitive failure');
    boom.statusCode = 502;
    errorHandler(boom, {}, prodRes, () => {});
    assert.equal(prodRes.statusCode, 502);
    assert.equal(prodRes.body.stack, undefined);
  } finally {
    if (prevEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevEnv;
  }
});

test('authMiddleware protects missing tokens, checks roles, and passes optional guests', async () => {
  const missingRes = createMockRes();
  let nextCalled = false;
  await protect({ headers: {} }, missingRes, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(missingRes.statusCode, 401);

  await optionalProtect({ headers: {} }, createMockRes(), () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);

  const guard = authorize('shopkeeper');
  const forbiddenRes = createMockRes();
  guard({ user: { role: 'customer' } }, forbiddenRes, () => {});
  assert.equal(forbiddenRes.statusCode, 403);

  let allowed = false;
  guard({ user: { role: 'shopkeeper' } }, createMockRes(), () => {
    allowed = true;
  });
  assert.equal(allowed, true);
});

test('Mongoose schemas strip secrets in User.toJSON and enforce validation rules', async () => {
  const user = new User({
    name: 'Aarav',
    phone: '9876543210',
    email: 'aarav@example.com',
    passwordHash: '$2a$10$hashed',
    loginOtpHash: '$2a$08$otp',
    loginOtpExpiresAt: new Date(),
    passwordResetOtpHash: '$2a$08$reset',
    passwordResetOtpExpiresAt: new Date(),
  });
  const json = user.toJSON();
  assert.equal(json.passwordHash, undefined);
  assert.equal(json.loginOtpHash, undefined);
  assert.equal(json.loginOtpExpiresAt, undefined);
  assert.equal(json.passwordResetOtpHash, undefined);
  assert.equal(json.passwordResetOtpExpiresAt, undefined);
  assert.equal(json.name, 'Aarav');

  const badShop = new Shop({
    ownerId: '507f1f77bcf86cd799439011',
    name: 'Apna Kirana',
    area: 'Vaishali',
    pincode: '123',
    address: 'Main Road',
    phone: '9876543210',
    deliveryRadiusKm: 25,
  });
  await assert.rejects(() => badShop.validate(), (err) => Boolean(err.errors?.pincode && err.errors?.deliveryRadiusKm));

  const validShop = new Shop({
    ownerId: '507f1f77bcf86cd799439011',
    name: 'Apna Kirana',
    area: 'Vaishali',
    pincode: '201002',
    address: 'Main Road',
    phone: '9876543210',
    bannerUrl: 'https://res.cloudinary.com/demo/image/upload/banner.jpg',
  });
  await validShop.validate();
  assert.equal(validShop.bannerUrl, 'https://res.cloudinary.com/demo/image/upload/banner.jpg');

  const badProduct = new Product({
    shopId: '507f1f77bcf86cd799439011',
    name: 'Atta',
    price: -10,
    unit: '5 kg',
  });
  await assert.rejects(() => badProduct.validate(), (err) => Boolean(err.errors?.price));

  const badOrder = new Order({
    customerId: '507f1f77bcf86cd799439011',
    shopId: '507f1f77bcf86cd799439012',
    items: [],
    itemsTotal: 100,
    totalAmount: 100,
    address: { street: 'Lane 2', landmark: 'Near Temple', phone: '9876543210' },
    deliveryOtp: '1234',
  });
  await assert.rejects(() => badOrder.validate(), (err) => Boolean(err.errors?.items));
});
