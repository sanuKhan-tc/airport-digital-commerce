import type { NextApiRequest, NextApiResponse } from 'next'
export default function handler(
  req: NextApiRequest,
  res: NextApiResponse<{ liveAvailable: false } | { code: string; message: string }>,
) {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('X-Robots-Tag', 'noindex, nofollow')

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({
      code: 'METHOD_NOT_ALLOWED',
      message: 'Only GET is supported on this integration readiness endpoint.',
    })
  }

  return res.status(200).json({ liveAvailable: false })
}
