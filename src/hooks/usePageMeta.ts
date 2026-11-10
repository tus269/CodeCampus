import { useEffect } from 'react'

export interface PageMetaOptions {
  title: string
  description?: string
}

/**
 * Hook quản lý tiêu đề trang và meta description chuẩn SEO & trợ năng
 * - Tự động định dạng document.title dạng "Tên trang · CodeCampus"
 * - Cập nhật thẻ meta description tương ứng với nội dung trang
 */
export function usePageMeta({ title, description }: PageMetaOptions) {
  useEffect(() => {
    const brand = 'CodeCampus'
    const formattedTitle = title.includes(brand) ? title : `${title} · ${brand}`
    document.title = formattedTitle

    if (description) {
      let metaTag = document.querySelector<HTMLMetaElement>('meta[name="description"]')
      if (!metaTag) {
        metaTag = document.createElement('meta')
        metaTag.name = 'description'
        document.head.appendChild(metaTag)
      }
      metaTag.content = description

      // Đồng bộ thẻ og:title & og:description nếu có
      const ogTitle = document.querySelector<HTMLMetaElement>('meta[property="og:title"]')
      if (ogTitle) {
        ogTitle.content = formattedTitle
      }
      const ogDesc = document.querySelector<HTMLMetaElement>('meta[property="og:description"]')
      if (ogDesc) {
        ogDesc.content = description
      }
    }
  }, [title, description])
}
