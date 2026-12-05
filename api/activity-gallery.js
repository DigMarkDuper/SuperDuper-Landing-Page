const FOLDER_ID = '107X5NlsePkfL4cUEcxMcubN7vGQ6weSi';

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=900, stale-while-revalidate=3600');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  const apiKey = process.env.GOOGLE_DRIVE_API_KEY;
  if (!apiKey) return res.status(200).json({ images: [], source: 'fallback' });

  const query = `'${FOLDER_ID}' in parents and trashed = false and mimeType contains 'image/'`;
  const params = new URLSearchParams({
    q: query,
    orderBy: 'modifiedTime desc',
    pageSize: '100',
    fields: 'files(id,name,mimeType,modifiedTime)',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
    key: apiKey
  });

  try {
    const response = await fetch('https://www.googleapis.com/drive/v3/files?' + params.toString());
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
