const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
])

export const MAX_IMAGE_FILE_SIZE = 10 * 1024 * 1024

export function validateImageFile(file, t) {
  if (!file || !ALLOWED_IMAGE_TYPES.has(file.type)) {
    return t('imageUpload.invalidType')
  }
  if (file.size > MAX_IMAGE_FILE_SIZE) {
    return t('imageUpload.tooLarge', { size: 10 })
  }
  return ''
}

export function getImageUploadError(error, t) {
  return error?.response?.data?.message || t('imageUpload.uploadFailed')
}
