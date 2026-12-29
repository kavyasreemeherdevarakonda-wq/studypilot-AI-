import { ZodError } from 'zod';
import multer from 'multer';

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    return res.status(400).json({
      error: firstIssue
        ? `${firstIssue.path.join('.') || 'Input'}: ${firstIssue.message}`
        : 'Validation failed.',
      details: err.flatten(),
    });
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        error: 'File exceeds the maximum allowed size of 10 MB.',
      });
    }
    return res.status(400).json({ error: err.message });
  }

  const statusCode = err.statusCode || err.status || 500;
  const isServerError = statusCode >= 500;

  if (isServerError) {
    console.error(`[StudyPilot Error ${statusCode}]`, err.message);
  }

  const clientMessage =
    statusCode === 500 && !err.code
      ? 'An unexpected server error occurred. Please try again.'
      : err.message || 'Request failed.';

  return res.status(statusCode).json({
    error: clientMessage,
    ...(err.code ? { code: err.code } : {}),
  });
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
