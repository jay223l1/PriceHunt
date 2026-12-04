const nodemailer = require("nodemailer");

let cachedTransporter = null;
let isEtherealFallback = false;

/**
 * Create or reuse an SMTP transporter.
 * Uses SMTP_HOST/SMTP_USER/SMTP_PASS (or EMAIL_USER/EMAIL_PASS for Gmail) from .env.
 * Falls back to an Ethereal test account if no SMTP credentials are configured.
 */
async function getTransporter() {
  if (cachedTransporter) {
    return { transporter: cachedTransporter, isEthereal: isEtherealFallback };
  }

  const smtpUser = process.env.SMTP_USER || process.env.EMAIL_USER;
  const smtpPass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
  const smtpHost = process.env.SMTP_HOST;

  if (smtpHost && smtpUser && smtpPass) {
    const port = parseInt(process.env.SMTP_PORT, 10) || 587;
    cachedTransporter = nodemailer.createTransport({
      host: smtpHost,
      port,
      secure: port === 465,
      auth: { user: smtpUser, pass: smtpPass },
    });
    isEtherealFallback = false;
    console.log(`[Email Service] Configured custom SMTP transporter (${smtpHost})`);
    return { transporter: cachedTransporter, isEthereal: false };
  }

  if (smtpUser && smtpPass) {
    cachedTransporter = nodemailer.createTransport({
      service: process.env.SMTP_SERVICE || "gmail",
      auth: { user: smtpUser, pass: smtpPass },
    });
    isEtherealFallback = false;
    console.log(`[Email Service] Configured ${process.env.SMTP_SERVICE || "gmail"} SMTP transporter`);
    return { transporter: cachedTransporter, isEthereal: false };
  }

  // Fallback to Ethereal test inbox when no .env SMTP credentials exist
  const testAccount = await nodemailer.createTestAccount();
  cachedTransporter = nodemailer.createTransport({
    host: "smtp.ethereal.email",
    port: 587,
    secure: false,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass,
    },
  });
  isEtherealFallback = true;
  console.log(`[Email Service] Using Ethereal test SMTP (${testAccount.user}). Set SMTP_USER & SMTP_PASS in server/.env for real inbox delivery.`);
  return { transporter: cachedTransporter, isEthereal: true };
}

function formatINR(num) {
  if (num === null || num === undefined) return "N/A";
  return "₹" + Number(num).toLocaleString("en-IN");
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Send a price-drop alert email to the user's signup email address.
 */
async function sendPriceAlertEmail({
  toEmail,
  userName,
  productTitle,
  productUrl,
  website,
  currentPrice,
  targetPrice,
  image,
}) {
  const safeName = escapeHtml(userName || "Hunter");
  const safeTitle = escapeHtml(productTitle);
  const safeStore = escapeHtml(website);
  const formattedCurrent = formatINR(currentPrice);
  const formattedTarget = formatINR(targetPrice);
  const fromAddress =
    process.env.SMTP_FROM ||
    process.env.SMTP_USER ||
    process.env.EMAIL_USER ||
    '"PriceHunt Alerts" <alerts@pricehunt.local>';

  const subject = `Price Drop Alert: ${productTitle.slice(0, 60)} is now ${formattedCurrent}!`;

  const text = [
    `Hi ${userName || "there"},`,
    ``,
    `Good news! A product you are tracking on PriceHunt has reached your target price.`,
    ``,
    `Product: ${productTitle}`,
    `Store: ${website}`,
    `Current Price: ${formattedCurrent}`,
    `Your Target Price: ${formattedTarget}`,
    ``,
    `Buy now: ${productUrl}`,
    ``,
    `— PriceHunt Price Tracker`,
  ].join("\n");

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; background: #f8fafc; padding: 24px; border-radius: 16px;">
      <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 28px;">
        <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 18px;">
          <span style="display: inline-block; background: linear-gradient(135deg, #4f46e5, #7c3aed); color: #ffffff; font-weight: 800; font-size: 15px; padding: 6px 12px; border-radius: 8px;">PriceHunt</span>
          <span style="background: #ecfdf5; color: #059669; border: 1px solid #a7f3d0; font-size: 12px; font-weight: 700; padding: 4px 10px; border-radius: 999px;">Target Price Reached</span>
        </div>

        <h2 style="margin: 0 0 10px; color: #0f172a; font-size: 20px;">Hi ${safeName}, your price alert triggered!</h2>
        <p style="margin: 0 0 20px; color: #475569; font-size: 14px; line-height: 1.5;">
          The product you set an alert for on <strong>${safeStore}</strong> is now at or below your target price.
        </p>

        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 20px;">
          ${image ? `<img src="${escapeHtml(image)}" alt="${safeTitle}" style="max-height: 120px; max-width: 100%; object-fit: contain; display: block; margin: 0 auto 12px;" />` : ""}
          <div style="font-size: 15px; font-weight: 700; color: #0f172a; margin-bottom: 12px;">${safeTitle}</div>
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <tr>
              <td style="padding: 4px 0; color: #64748b;">Current Price on ${safeStore}:</td>
              <td style="padding: 4px 0; text-align: right; font-size: 18px; font-weight: 800; color: #16a34a;">${formattedCurrent}</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; color: #64748b;">Your Target Price:</td>
              <td style="padding: 4px 0; text-align: right; font-weight: 700; color: #334155;">${formattedTarget}</td>
            </tr>
          </table>
        </div>

        <a href="${escapeHtml(productUrl)}" target="_blank" rel="noopener noreferrer" style="display: block; text-align: center; background: #4f46e5; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 15px; padding: 13px 20px; border-radius: 10px;">
          Buy on ${safeStore} Now ↗
        </a>

        <p style="margin: 18px 0 0; color: #94a3b8; font-size: 12px; text-align: center;">
          This alert was sent to ${escapeHtml(toEmail)} because you enabled a price alert on PriceHunt.
        </p>
      </div>
    </div>
  `;

  try {
    const { transporter, isEthereal } = await getTransporter();
    const info = await transporter.sendMail({
      from: fromAddress,
      to: toEmail,
      subject,
      text,
      html,
    });

    const previewUrl = isEthereal ? nodemailer.getTestMessageUrl(info) : null;
    console.log(`[Email Service] Alert sent to ${toEmail} (${productTitle.slice(0, 40)}... @ ${formattedCurrent})`);
    if (previewUrl) {
      console.log(`[Email Service] Ethereal Preview URL: ${previewUrl}`);
    }

    return {
      sent: true,
      messageId: info.messageId,
      previewUrl: previewUrl || null,
      isEthereal,
    };
  } catch (err) {
    console.warn(`[Email Service] Delivery failed (${err.message}). Logging alert payload for ${toEmail}:`);
    console.log(`[ALERT LOG] To: ${toEmail} | ${productTitle} | Current: ${formattedCurrent} | Target: ${formattedTarget}`);
    return {
      sent: false,
      error: err.message,
      previewUrl: null,
    };
  }
}

module.exports = { sendPriceAlertEmail };

