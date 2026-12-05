const FOLDER_ID = '107X5NlsePkfL4cUEcxMcubN7vGQ6weSi';
const DRIVE_READONLY_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';

let cachedToken;
let tokenExpiresAt = 0;

function base64url(value) {
  return Buffer.from(value).toString('base64url');
}

async function getAccessToken(account) {
  if (cachedToken && Date.now() < tokenExpiresAt - 60_000) return cachedToken;

  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = base64url(JSON.stringify({
    iss: account.client_email,
    scope: DRIVE_READONLY_SCOPE,
    aud: account.token_uri || 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600
  }));
  const unsigned = header + '.' + claims;
  const signer = require('node:crypto').createSign('RSA-SHA256');
  signer.update(unsigned);
  signer.end();
  const assertion = unsigned + '.' + signer.sign(account.private_key, 'base64url');
  const tokenResponse = await fetch(account.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion
    })
  });
  if (!tokenResponse.ok) throw new Error('Google service account authentication failed.');
  const token = await tokenResponse.json();
  cachedToken = token.access_token;
  tokenExpiresAt = Date.now() + Number(token.expires_in || 3600) * 1000;
  return cachedToken;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=900, stale-while-revalidate=3600');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  let account;
  try {
    account = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON || 'null');
  } catch (error) {
    return res.status(500).json({ images: [], error: 'Drive feed credentials are invalid.' });
  }
  if (!account || account.type !== 'service_account' || !account.client_email || !account.private_key) {
    return res.status(200).json({ images: [], source: 'fallback' });
  }

  const query = `'${FOLDER_ID}' in parents and trashed = false and mimeType contains 'image/'`;
  const params = new URLSearchParams({
    q: query,
    orderBy: 'modifiedTime desc',
    pageSize: '100',
    fields: 'files(id,name,mimeType,modifiedTime)',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true'
  });

  try {
    const accessToken = await getAccessToken(account);
    const response = await fetch('https://www.googleapis.com/drive/v3/files?' + params.toString(), {
      headers: { Authorization: 'Bearer ' + accessToken }
    });
    if (!response.ok) {
      return res.status(502).json({ images: [], error: 'Drive photo feed is temporarily unavailable.' });
    }
    const data = await response.json();
    const images = Array.isArray(data.files) ? data.files.filter((file) =>
      file && /^[A-Za-z0-9_-]+$/.test(file.id || '') && /^image\//.test(file.mimeType || '')
    ) : [];
    return res.status(200).json({ images });
  } catch (error) {
    return res.status(502).json({ images: [], error: 'Drive photo feed is temporarily unavailable.' });
  }
};
