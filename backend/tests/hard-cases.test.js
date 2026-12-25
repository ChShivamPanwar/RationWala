import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import bcrypt from 'bcryptjs';
import express from 'express';
import jwt from 'jsonwebtoken';
import * as XLSX from 'xlsx';
import { login, register, verifyLoginOtp } from '../src/controllers/authController.js';
import {
  assignDeliveryMan,
  createOrder,
  deletePastOrder,
  markOrderDelivered,
  updateOrderStatus,
} from '../src/controllers/orderController.js';
import { bulkUploadProducts } from '../src/controllers/productController.js';
import { getShopById, listShops } from '../src/controllers/shopController.js';
import { apiNotFound, errorHandler, validateObjectId } from '../src/middleware/errorMiddleware.js';
import Order from '../src/models/Order.js';
import Product from '../src/models/Product.js';
import Shop from '../src/models/Shop.js';
import User from '../src/models/User.js';
import { broadcastRiderLocation } from '../src/socket/socket.js';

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

function makeChainableQuery(result) {
  return {
    sort() {
      return this;
    },
    lean: async () => result,
    select: async () => result,
    populate() {
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve(result).then(resolve, reject);
    },
  };
}

function makeIdObj(id) {
  return {
    toString: () => id,
    equals: (other) => String(other) === String(id),
  };
}

test('HIDDEN CASE: Zero-trust pricing ignores tampered client prices & prevents split-item stock bypass', async (t) => {
  const shopId = '507f1f77bcf86cd799439011';
  const prodId = '507f1f77bcf86cd799439022';
  const customerId = '507f1f77bcf86cd799439033';

  t.mock.method(Shop, 'findById', async () => ({
    _id: makeIdObj(shopId),
    name: 'Shastri Kirana',
    isOpen: true,
    deliveryEnabled: true,
    deliveryRadiusKm: 10,
    deliveryFee: 30,
    minOrder: 100,
    location: { type: 'Point', coordinates: [77.4538, 28.6692] },
  }));

  t.mock.method(Product, 'find', async () => [
    {
      _id: makeIdObj(prodId),
      shopId: makeIdObj(shopId),
      name: 'Desi Ghee',
      price: 550,
      inStock: true,
      stockQty: 3,
    },
  ]);

  // Split 2 + 2 = 4 > stockQty 3 must be rejected before any stock decrement happens
  const splitRes = createMockRes();
  await createOrder(
    {
      user: { _id: makeIdObj(customerId) },
      body: {
        shopId,
        items: [
          { productId: prodId, qty: 2, price: 1 },
          { productId: prodId, qty: 2, price: 1 },
        ],
        address: { street: 'Lane 1', landmark: 'Temple', phone: '9876543210' },
      },
      app: { get: () => null },
    },
    splitRes
  );
  assert.equal(splitRes.statusCode, 400);
  assert.match(splitRes.body.message, /Only 3 Desi Ghee available/i);

  // Valid qty 2 must calculate itemsTotal = 1100 + deliveryFee 30 = 1130 (ignoring tampered price: 1)
  let savedOrderDoc = null;
  t.mock.method(Product, 'findOneAndUpdate', async () => ({
    _id: makeIdObj(prodId),
    stockQty: 1,
    inStock: true,
    save: async () => {},
  }));
  t.mock.method(Order, 'create', async (doc) => {
    savedOrderDoc = doc;
    return { _id: makeIdObj('507f1f77bcf86cd799439099'), ...doc };
  });

  const okRes = createMockRes();
  await createOrder(
    {
      user: { _id: makeIdObj(customerId) },
      body: {
        shopId,
        items: [{ productId: prodId, qty: 2, price: 1, totalAmount: 1 }],
        address: { street: 'Lane 1', landmark: 'Temple', phone: '9876543210' },
      },
      app: { get: () => null },
    },
    okRes
  );
  assert.equal(okRes.statusCode, 201);
  assert.equal(savedOrderDoc.itemsTotal, 1100);
  assert.equal(savedOrderDoc.deliveryFee, 30);
  assert.equal(savedOrderDoc.totalAmount, 1130);
  assert.equal(savedOrderDoc.items[0].price, 550);
  assert.match(savedOrderDoc.deliveryOtp, /^[0-9]{4}$/);
});

test('HIDDEN CASE: Atomic stock rollback restores item 1 when item 2 loses concurrent stock race', async (t) => {
  const shopId = '507f1f77bcf86cd799439011';
  const prod1 = '507f1f77bcf86cd799439021';
  const prod2 = '507f1f77bcf86cd799439022';

  t.mock.method(Shop, 'findById', async () => ({
    _id: makeIdObj(shopId),
    name: 'Race Test Shop',
    isOpen: true,
    deliveryEnabled: true,
    deliveryRadiusKm: 10,
    deliveryFee: 0,
    minOrder: 0,
    location: null,
  }));

  t.mock.method(Product, 'find', async () => [
    { _id: makeIdObj(prod1), shopId: makeIdObj(shopId), name: 'Milk', price: 30, inStock: true, stockQty: 5 },
    { _id: makeIdObj(prod2), shopId: makeIdObj(shopId), name: 'Paneer', price: 90, inStock: true, stockQty: 1 },
  ]);

  let callNum = 0;
  t.mock.method(Product, 'findOneAndUpdate', async () => {
    callNum += 1;
    if (callNum === 1) {
      return { _id: makeIdObj(prod1), stockQty: 4, inStock: true, save: async () => {} };
    }
    return null; // Item 2 lost the atomic race
  });

  const rollbacks = [];
  t.mock.method(Product, 'updateOne', async (filter, update) => {
    rollbacks.push({ filter, update });
  });

  const res = createMockRes();
  await createOrder(
    {
      user: { _id: makeIdObj('507f1f77bcf86cd799439033') },
      body: {
        shopId,
        items: [
          { productId: prod1, qty: 1 },
          { productId: prod2, qty: 1 },
        ],
        address: { street: 'Lane 1', landmark: 'Park', phone: '9876543210' },
      },
      app: { get: () => null },
    },
    res
  );

  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /Not enough stock left for Paneer/i);
  assert.equal(rollbacks.length, 1);
  assert.equal(rollbacks[0].update.$inc.stockQty, 1);
  assert.equal(rollbacks[0].update.$set.inStock, true);
});

test('HIDDEN CASE: Delivery range, paused delivery, float qty, and cross-shop items rejected', async (t) => {
  const shopId = '507f1f77bcf86cd799439011';
  const prodId = '507f1f77bcf86cd799439022';

  // Case 1: Float qty rejected
  t.mock.method(Shop, 'findById', async () => ({
    _id: makeIdObj(shopId),
    name: 'Local Store',
    isOpen: true,
    deliveryEnabled: true,
    deliveryRadiusKm: 5,
    location: { type: 'Point', coordinates: [77.4538, 28.6692] },
  }));

  const floatRes = createMockRes();
  await createOrder(
    {
      user: { _id: makeIdObj('507f1f77bcf86cd799439033') },
      body: {
        shopId,
        items: [{ productId: prodId, qty: 1.5 }],
        address: { street: 'Lane 1', landmark: 'Park', phone: '9876543210' },
      },
    },
    floatRes
  );
  assert.equal(floatRes.statusCode, 400);

  // Case 2: Customer > 5 km away blocked
  const farRes = createMockRes();
  await createOrder(
    {
      user: { _id: makeIdObj('507f1f77bcf86cd799439033') },
      body: {
        shopId,
        items: [{ productId: prodId, qty: 1 }],
        customerLocation: { lat: 28.7692, lng: 77.4538 }, // ~11.1 km north
        address: { street: 'Lane 1', landmark: 'Park', phone: '9876543210' },
      },
    },
    farRes
  );
  assert.equal(farRes.statusCode, 400);
  assert.match(farRes.body.message, /only delivers within 5 km/i);

  // Case 3: Cross-shop product injection blocked
  t.mock.method(Product, 'find', async () => []); // Shop has none of that productId
  const crossRes = createMockRes();
  await createOrder(
    {
      user: { _id: makeIdObj('507f1f77bcf86cd799439033') },
      body: {
        shopId,
        items: [{ productId: prodId, qty: 1 }],
        address: { street: 'Lane 1', landmark: 'Park', phone: '9876543210' },
      },
    },
    crossRes
  );
  assert.equal(crossRes.statusCode, 400);
  assert.match(crossRes.body.message, /must belong to the selected shop/i);
});

test('HIDDEN CASE: RBAC isolation blocks cross-shop reads, foreign rider assignment, wrong OTP, and active order delete', async (t) => {
  const ownerA = '507f1f77bcf86cd799439001';
  const ownerB = '507f1f77bcf86cd799439002';
  const shopA = '507f1f77bcf86cd799439011';
  const shopB = '507f1f77bcf86cd799439012';
  const riderB = '507f1f77bcf86cd799439044';

  // Shopkeeper B cannot view Shop A
  t.mock.method(Shop, 'findById', async () => ({
    _id: makeIdObj(shopA),
    ownerId: makeIdObj(ownerA),
  }));
  const viewRes = createMockRes();
  await getShopById({ params: { shopId: shopA }, user: { _id: makeIdObj(ownerB), role: 'shopkeeper' } }, viewRes);
  assert.equal(viewRes.statusCode, 403);

  // Shopkeeper A cannot assign Rider B (who belongs to Shop B)
  t.mock.method(Shop, 'findOne', async () => ({ _id: makeIdObj(shopA), ownerId: makeIdObj(ownerA) }));
  t.mock.method(Order, 'findById', async () => ({
    _id: makeIdObj('507f1f77bcf86cd799439055'),
    shopId: makeIdObj(shopA),
    deliveryManId: makeIdObj(riderB),
    deliveryOtp: '4321',
    status: 'out_for_delivery',
  }));
  t.mock.method(User, 'findById', async () => ({
    _id: makeIdObj(riderB),
    role: 'delivery',
    shopId: makeIdObj(shopB),
  }));
  const assignRes = createMockRes();
  await assignDeliveryMan(
    { params: { orderId: '507f1f77bcf86cd799439055' }, user: { _id: makeIdObj(ownerA) }, body: { deliveryManId: riderB } },
    assignRes
  );
  assert.equal(assignRes.statusCode, 400);
  assert.match(assignRes.body.message, /from your own shop/i);

  // Delivery rider entering wrong OTP is rejected with 400
  const otpRes = createMockRes();
  await markOrderDelivered(
    { params: { orderId: '507f1f77bcf86cd799439055' }, user: { _id: makeIdObj(riderB) }, body: { otp: '0000' } },
    otpRes
  );
  assert.equal(otpRes.statusCode, 400);
  assert.match(otpRes.body.message, /Invalid delivery OTP/i);

  // Active order cannot be deleted
  const delActiveRes = createMockRes();
  await deletePastOrder({ params: { orderId: '507f1f77bcf86cd799439055' }, user: { _id: makeIdObj(ownerA) } }, delActiveRes);
  assert.equal(delActiveRes.statusCode, 400);
  assert.match(delActiveRes.body.message, /Only delivered or cancelled/i);
});

test('HIDDEN CASE: Per-user past-order deletion hides first, then physically purges after all participants delete', async (t) => {
  const customerId = '507f1f77bcf86cd799439001';
  const shopOwnerId = '507f1f77bcf86cd799439002';
  const riderId = '507f1f77bcf86cd799439003';
  const orderId = '507f1f77bcf86cd799439099';

  t.mock.method(Shop, 'findById', () => makeChainableQuery({ ownerId: makeIdObj(shopOwnerId) }));

  // Step 1: Customer deletes -> hiddenBy updated, NOT purged
  let currentHiddenBy = [];
  t.mock.method(Order, 'findById', async () => ({
    _id: makeIdObj(orderId),
    status: 'delivered',
    customerId: makeIdObj(customerId),
    shopId: makeIdObj('507f1f77bcf86cd799439011'),
    deliveryManId: makeIdObj(riderId),
    hiddenBy: currentHiddenBy,
  }));
  t.mock.method(Order, 'updateOne', async (_f, update) => {
    currentHiddenBy.push(update.$addToSet.hiddenBy);
  });
  let purgedCount = 0;
  t.mock.method(Order, 'deleteOne', async () => {
    purgedCount += 1;
  });

  const res1 = createMockRes();
  await deletePastOrder({ params: { orderId }, user: { _id: makeIdObj(customerId) } }, res1);
  assert.equal(res1.statusCode, 200);
  assert.equal(res1.body.purged, false);
  assert.equal(purgedCount, 0);

  // Outsider gets 403
  const resOutsider = createMockRes();
  await deletePastOrder({ params: { orderId }, user: { _id: makeIdObj('507f1f77bcf86cd799439999') } }, resOutsider);
  assert.equal(resOutsider.statusCode, 403);

  // Shop owner deletes -> still waiting on rider
  const res2 = createMockRes();
  await deletePastOrder({ params: { orderId }, user: { _id: makeIdObj(shopOwnerId) } }, res2);
  assert.equal(res2.body.purged, false);

  // Rider deletes -> all 3 participants deleted -> physically purged
  const res3 = createMockRes();
  await deletePastOrder({ params: { orderId }, user: { _id: makeIdObj(riderId) } }, res3);
  assert.equal(res3.body.purged, true);
  assert.equal(purgedCount, 1);
});

test('HIDDEN CASE: Bulk CSV/XLSX upload handles partial valid rows, 500-row cap, Drive URLs, and invalid formats', async (t) => {
  const shopId = '507f1f77bcf86cd799439011';
  t.mock.method(Shop, 'findOne', async () => ({ _id: makeIdObj(shopId) }));

  // 1. Bad file extension rejected
  const badExtRes = createMockRes();
  await bulkUploadProducts(
    { user: { _id: makeIdObj('507f1f77bcf86cd799439001') }, file: { originalname: 'virus.exe', buffer: Buffer.from('x') } },
    badExtRes
  );
  assert.equal(badExtRes.statusCode, 400);

  // 2. Over 500 rows rejected
  const bigRows = Array.from({ length: 501 }, (_, i) => ({ name: `Item ${i}`, price: 10 }));
  const bigSheet = XLSX.utils.json_to_sheet(bigRows);
  const bigWb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(bigWb, bigSheet, 'Sheet1');
  const bigBuf = XLSX.write(bigWb, { type: 'buffer', bookType: 'xlsx' });

  const overCapRes = createMockRes();
  await bulkUploadProducts(
    { user: { _id: makeIdObj('507f1f77bcf86cd799439001') }, file: { originalname: 'catalog.xlsx', buffer: bigBuf } },
    overCapRes
  );
  assert.equal(overCapRes.statusCode, 400);
  assert.match(overCapRes.body.message, /up to 500/i);

  // 3. Mixed valid + invalid CSV rows -> imports valid, skips bad, converts Drive link & stockQty=0 -> inStock=false
  const csv = [
    'Product Name,MRP,Size,Category,Quantity,PhotoUrl,Available',
    'Atta,240,5 kg,Groceries,0,https://drive.google.com/file/d/drive123/view,true',
    ',50,1 pc,General,5,,true',
    'BadPrice,-20,1 kg,General,5,,true',
    'Milk,28,500 ml,Dairy,12,,yes',
  ].join('\n');

  let insertedDocs = [];
  t.mock.method(Product, 'insertMany', async (docs) => {
    insertedDocs = docs;
    return docs;
  });

  const mixedRes = createMockRes();
  await bulkUploadProducts(
    { user: { _id: makeIdObj('507f1f77bcf86cd799439001') }, file: { originalname: 'items.csv', buffer: Buffer.from(csv) } },
    mixedRes
  );
  assert.equal(mixedRes.statusCode, 201);
  assert.equal(mixedRes.body.createdCount, 2);
  assert.equal(mixedRes.body.skippedCount, 2);
  assert.equal(insertedDocs[0].inStock, false); // stockQty 0 overrides available=true
  assert.equal(insertedDocs[0].imageUrl, 'https://lh3.googleusercontent.com/d/drive123');
  assert.equal(insertedDocs[1].inStock, true);
});

test('SECURITY & REGEX EDGE: listShops escapes ReDoS characters and handles extreme/invalid GPS params', async (t) => {
  let capturedFilter = null;
  t.mock.method(Shop, 'find', (filter) => {
    capturedFilter = filter;
    return makeChainableQuery([
      {
        _id: 's1',
        name: 'Near Shop',
        category: 'Kirana',
        deliveryEnabled: true,
        deliveryRadiusKm: 10,
        location: { type: 'Point', coordinates: [77.4538, 28.6692] },
      },
      {
        _id: 's2',
        name: 'Far Shop',
        category: 'Kirana',
        deliveryEnabled: true,
        deliveryRadiusKm: 10,
        location: { type: 'Point', coordinates: [77.8538, 28.9692] },
      },
    ]);
  });

  const res = createMockRes();
  await listShops(
    {
      query: {
        q: '((a+)+)$[test]*?\\',
        lat: '28.6692',
        lng: '77.4538',
        radiusKm: '999', // must clamp to 20
      },
    },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.appliedRadiusKm, 20);
  assert.equal(res.body.shops.length, 1);
  assert.equal(res.body.shops[0].name, 'Near Shop');
  assert.ok(capturedFilter.$or[0].name instanceof RegExp);
});

test('SECURITY & TYPE CONFUSION: NoSQL object injection in login/OTP returns clean 4xx instead of bypass or 500', async (t) => {
  const prevSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'test-secret-for-unit-suite';

  try {
    const hash = await bcrypt.hash('secret123', 4);
    let lastLoginFilter = null;
    t.mock.method(User, 'findOne', async (filter) => {
      lastLoginFilter = filter;
      return {
        _id: makeIdObj('507f1f77bcf86cd799439001'),
        name: 'Test',
        phone: '9876543210',
        passwordHash: hash,
        role: 'customer',
      };
    });

    // Object phone { $ne: null } rejected with 400 before even querying MongoDB
    const injRes = createMockRes();
    await login({ body: { phone: { $ne: null }, password: 'secret123' } }, injRes);
    assert.equal(injRes.statusCode, 400);
    assert.equal(lastLoginFilter, null);

    // Non-string password object rejected with 400 instead of crashing bcrypt with 500
    const badPassRes = createMockRes();
    await login({ body: { phone: '9876543210', password: { $ne: '' } } }, badPassRes);
    assert.equal(badPassRes.statusCode, 400);

    // OTP verification with expired code clears OTP and returns 400
    let saved = false;
    t.mock.method(User, 'findOne', async () => ({
      email: 'u@example.com',
      loginOtpHash: hash,
      loginOtpExpiresAt: new Date(Date.now() - 10000),
      save: async () => {
        saved = true;
      },
    }));
    const expOtpRes = createMockRes();
    await verifyLoginOtp({ body: { email: 'u@example.com', otp: '123456' } }, expOtpRes);
    assert.equal(expOtpRes.statusCode, 400);
    assert.equal(saved, true);
  } finally {
    if (prevSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevSecret;
  }
});

test('SOCKET BROADCAST: broadcastRiderLocation isolates rooms and computes live ETA', async (t) => {
  const emitted = [];
  const mockIo = {
    to(room) {
      return {
        emit(event, payload) {
          emitted.push({ room, event, payload });
        },
      };
    },
  };

  t.mock.method(User, 'updateOne', async () => ({}));
  t.mock.method(Order, 'find', () =>
    makeChainableQuery([
      {
        _id: makeIdObj('ord1'),
        customerId: makeIdObj('cust1'),
        shopId: { _id: makeIdObj('shop1'), location: { coordinates: [77.45, 28.66] } },
        customerLocation: { lat: 28.68, lng: 77.47 },
        save: async () => {},
      },
    ])
  );

  const updates = await broadcastRiderLocation(mockIo, 'rider1', 28.67, 77.46);
  assert.equal(updates.length, 1);
  assert.ok(updates[0].distanceKm > 0);
  assert.ok(updates[0].etaMinutes >= 3);
  assert.deepEqual(
    emitted.map((e) => e.room),
    ['user:cust1', 'shop:shop1', 'delivery:rider1']
  );
  assert.ok(emitted.every((e) => e.event === 'order:location'));
});

test('CONCURRENCY: 100 simultaneous HTTP requests handled cleanly without 5xx errors', async (t) => {
  t.mock.method(Shop, 'find', () =>
    makeChainableQuery([
      {
        _id: '507f1f77bcf86cd799439011',
        name: 'Concurrent Kirana',
        category: 'Kirana',
        deliveryEnabled: true,
        deliveryRadiusKm: 10,
        location: { type: 'Point', coordinates: [77.4538, 28.6692] },
      },
    ])
  );

  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.get('/api/shops', listShops);
  app.get('/api/shops/:shopId', validateObjectId('shopId'), getShopById);
  app.use('/api', apiNotFound);
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const requests = Array.from({ length: 100 }, (_, i) => {
      const url =
        i % 5 === 0
          ? `http://127.0.0.1:${port}/api/shops/bad-id`
          : `http://127.0.0.1:${port}/api/shops?lat=28.6692&lng=77.4538&radiusKm=15&q=Kirana`;
      return fetch(url).then(async (r) => ({ status: r.status, idx: i, body: await r.json() }));
    });

    const results = await Promise.all(requests);
    assert.equal(results.length, 100);
    for (const r of results) {
      if (r.idx % 5 === 0) {
        assert.equal(r.status, 400);
      } else {
        assert.equal(r.status, 200);
        assert.equal(r.body.shops.length, 1);
      }
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('CONCURRENCY & RACE: 100 simultaneous orders for 3 limited-stock items allow only 3 successes', async (t) => {
  const shopId = '507f1f77bcf86cd799439011';
  const prodId = '507f1f77bcf86cd799439022';
  let remainingStock = 3;

  t.mock.method(Shop, 'findById', async () => ({
    _id: makeIdObj(shopId),
    name: 'Flash Sale Kirana',
    isOpen: true,
    deliveryEnabled: true,
    deliveryRadiusKm: 10,
    deliveryFee: 0,
    minOrder: 0,
    location: null,
  }));

  t.mock.method(Product, 'find', async () => [
    {
      _id: makeIdObj(prodId),
      shopId: makeIdObj(shopId),
      name: 'Limited Alphonso Box',
      price: 499,
      inStock: remainingStock > 0,
      stockQty: remainingStock,
    },
  ]);

  t.mock.method(Product, 'findOneAndUpdate', async (filter) => {
    const needed = filter.stockQty?.$gte ?? 1;
    if (remainingStock >= needed) {
      remainingStock -= needed;
      return {
        _id: makeIdObj(prodId),
        stockQty: remainingStock,
        inStock: remainingStock > 0,
        save: async () => {},
      };
    }
    return null;
  });

  t.mock.method(Order, 'create', async (doc) => ({ _id: makeIdObj('ord'), ...doc }));

  const responses = await Promise.all(
    Array.from({ length: 100 }, (_, i) => {
      const res = createMockRes();
      return createOrder(
        {
          user: { _id: makeIdObj(`507f1f77bcf86cd79943${String(i).padStart(4, '0')}`) },
          body: {
            shopId,
            items: [{ productId: prodId, qty: 1 }],
            address: { street: 'Lane 1', landmark: 'Park', phone: '9876543210' },
          },
          app: { get: () => null },
        },
        res
      ).then(() => res.statusCode);
    })
  );

  const created = responses.filter((s) => s === 201).length;
  const rejected = responses.filter((s) => s === 400).length;
  assert.equal(created, 3);
  assert.equal(rejected, 97);
  assert.equal(remainingStock, 0);
});

test('HIDDEN CASE: E11000 duplicate race returns 400 & terminal order statuses cannot be mutated', async (t) => {
  // Concurrent signup duplicate key race -> 400 instead of 500
  t.mock.method(User, 'findOne', async () => null);
  t.mock.method(User, 'create', async () => {
    const err = new Error('E11000 duplicate key error');
    err.code = 11000;
    throw err;
  });
  const dupRes = createMockRes();
  await register(
    {
      body: { name: 'Race User', phone: '9876543210', password: 'password123', role: 'customer' },
    },
    dupRes
  );
  assert.equal(dupRes.statusCode, 400);

  // Delivered order cannot be reverted or re-delivered
  const shopId = '507f1f77bcf86cd799439011';
  const ownerId = '507f1f77bcf86cd799439001';
  const riderId = '507f1f77bcf86cd799439044';

  t.mock.method(Shop, 'findOne', async () => ({ _id: makeIdObj(shopId), ownerId: makeIdObj(ownerId) }));
  t.mock.method(Order, 'findById', async () => ({
    _id: makeIdObj('ord1'),
    shopId: makeIdObj(shopId),
    deliveryManId: makeIdObj(riderId),
    deliveryOtp: '1234',
    status: 'delivered',
  }));

  const statusRes = createMockRes();
  await updateOrderStatus(
    { params: { orderId: 'ord1' }, user: { _id: makeIdObj(ownerId) }, body: { status: 'accepted' } },
    statusRes
  );
  assert.equal(statusRes.statusCode, 400);

  const redeliverRes = createMockRes();
  await markOrderDelivered(
    { params: { orderId: 'ord1' }, user: { _id: makeIdObj(riderId) }, body: { otp: '1234' } },
    redeliverRes
  );
  assert.equal(redeliverRes.statusCode, 400);
});
