import { problemMessage } from '@/lib/api/errors'

const URL_ = '/api/mt/api/v1/profile/avatar'
const SIDE = 256

async function ensureOk(res: Response) {
  if (!res.ok) throw new Error(await problemMessage(res.clone()))
}

// The API takes at most 200 KB and never decodes images: a small square JPEG is made here.
async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file).catch(() => { throw new Error('Elige una imagen PNG, JPG o WEBP.') })
  const side = Math.min(image.width, image.height)
  const canvas = Object.assign(document.createElement('canvas'), { width: SIDE, height: SIDE })
  canvas.getContext('2d')!.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIDE, SIDE)
  return new Promise((done, fail) => canvas.toBlob(b => (b ? done(b) : fail(new Error('No se pudo leer la imagen.'))), 'image/jpeg', 0.85))
}

export async function uploadAvatar(file: File) {
  const form = new FormData()
  form.append('file', await shrink(file), 'avatar.jpg')
  await ensureOk(await fetch(URL_, { method: 'PUT', body: form }))
}

export const removeAvatar = async () => ensureOk(await fetch(URL_, { method: 'DELETE' }))
