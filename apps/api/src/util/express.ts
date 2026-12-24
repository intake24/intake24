import type { Request, Response } from 'express';

/**
 * Aborts when the client disconnects.
 */
export function abortOnClose(req: Request, res: Response): AbortSignal {
  const abortController = new AbortController();
  res.on('close', () => abortController.abort());
  if (req.socket.destroyed)
    abortController.abort();

  return abortController.signal;
}
