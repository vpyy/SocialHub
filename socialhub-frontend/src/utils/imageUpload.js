const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
])

const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024

export function validateImageUpload(file, t) {
  if (!file || !ALLOWED_IMAGE_TYPES.has(file.type?.toLowerCase())) {
    return {
      valid: false,
      message: t('imageUpload.invalidType', {
        defaultValue: 'Chỉ chấp nhận ảnh JPEG, PNG, WebP hoặc GIF.',
      }),
    }
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return {
      valid: false,
      message: t('imageUpload.tooLarge', {
        defaultValue: 'Ảnh không được vượt quá 10 MB.',
      }),
    }
  }

  return { valid: true, message: '' }
}

export function getImageUploadErrorMessage(error, t) {
  return error?.response?.data?.message || t('imageUpload.failed', {
    defaultValue: 'Không thể tải ảnh lên. Vui lòng thử lại.',
  })
}
