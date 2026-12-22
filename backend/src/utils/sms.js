/**
 * Sends a 6-digit login OTP to a registered 10-digit Indian mobile number.
 * Uses Fast2SMS when FAST2SMS_API_KEY is configured in .env / Railway;
 * otherwise runs in zero-cost demo mode and returns demoOtp so testing/usage still works.
 */
export async function sendOtpSms(phone, otp) {
  const apiKey = process.env.FAST2SMS_API_KEY?.trim();

  if (!apiKey) {
    console.log(`[OTP DEMO MODE] RationWala login OTP for ${phone}: ${otp}`);
    return { channel: 'demo', demoOtp: otp };
  }

  const response = await fetch('https://www.fast2sms.com/dev/bulkV2', {
    method: 'POST',
    headers: {
      authorization: apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      route: 'otp',
      variables_values: otp,
      numbers: phone,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`SMS provider error (${response.status}): ${text}`);
  }

  return { channel: 'sms' };
}
