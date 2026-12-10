import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Archive, Check, CheckCircle2, Copy, Download, Edit3, Eye, Globe,
  Plus, Sparkles, Star, Trash2, Upload, X,
} from 'lucide-react'
import { apiRequest, formatINR, getApiBase, resolveMediaUrl } from '../services/api'
import { SITE_URL } from '../hooks/useSiteSettings'

interface ProductFormState {
  id?: number
  title: string
  slug: string
  sku: string
  category: string
  short_description: string
  description: string
  whats_included_text: string
  regular_price: string
  discount_price: string
  is_quotation_only: boolean
  catalogue_segment: string
  stock_quantity: string
  low_stock_threshold: string
  weight_grams: string
  length_cm: string
  breadth_cm: string
  height_cm: string
  is_active: boolean
  is_featured: boolean
  is_bestseller: boolean
  is_seasonal: boolean
  seo_title: string
  seo_description: string
}

const EMPTY_FORM: ProductFormState = {
  title: '',
  slug: '',
  sku: '',
  category: '',
  short_description: '',
  description: '',
  whats_included_text: '',
  regular_price: '',
  discount_price: '',
  is_quotation_only: false,
  catalogue_segment: 'STANDARD',
  stock_quantity: '10',
  low_stock_threshold: '5',
  weight_grams: '850',
  length_cm: '30',
  breadth_cm: '25',
  height_cm: '12',
  is_active: true,
  is_featured: false,
  is_bestseller: false,
  is_seasonal: false,
  seo_title: '',
  seo_description: '',
}

export function AdminProductsPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [segmentFilter, setSegmentFilter] = useState('')
  const [archivedFilter, setArchivedFilter] = useState('false')
  const [page, setPage] = useState(1)
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view' | null>(null)
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM)
  const [editingProduct, setEditingProduct] = useState<any>(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [msg, setMsg] = useState<{ text: string; type: 'ok' | 'err' } | null>(null)
  const [uploadCelebration, setUploadCelebration] = useState<{ title: string; subtitle: string } | null>(null)

  const triggerUploadCelebration = (title: string, subtitle: string) => {
    setUploadCelebration({ title, subtitle })
    window.setTimeout(() => {
      setUploadCelebration((curr) => (curr?.title === title && curr?.subtitle === subtitle ? null : curr))
    }, 2800)
  }

  const invalidateCatalogueCaches = () => {
    refetch()
    queryClient.invalidateQueries({ queryKey: ['products'] })
    queryClient.invalidateQueries({ queryKey: ['product'] })
    queryClient.invalidateQueries({ queryKey: ['bestsellers'] })
    queryClient.invalidateQueries({ queryKey: ['featured-products'] })
    queryClient.invalidateQueries({ queryKey: ['wedding-catalogue-products'] })
    queryClient.invalidateQueries({ queryKey: ['corporate-catalogue-products'] })
  }
  const [primaryImageFile, setPrimaryImageFile] = useState<File | null>(null)
  const [primaryImagePreview, setPrimaryImagePreview] = useState<string | null>(null)
  const [additionalImageFiles, setAdditionalImageFiles] = useState<File[]>([])
  const [additionalImagePreviews, setAdditionalImagePreviews] = useState<string[]>([])
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const primaryFileInputRef = useRef<HTMLInputElement | null>(null)
  const additionalFileInputRef = useRef<HTMLInputElement | null>(null)

  const qs = new URLSearchParams()
  if (search.trim()) qs.set('search', search.trim())
  if (segmentFilter) qs.set('catalogue_segment', segmentFilter)
  if (archivedFilter) qs.set('archived', archivedFilter)
  qs.set('page', String(page))

  const { data: prodRes, refetch, isLoading } = useQuery({
    queryKey: ['admin-products', qs.toString()],
    queryFn: () => apiRequest(`/admin/products/?${qs.toString()}`),
  })
  const { data: categories = [] } = useQuery<any[]>({
    queryKey: ['admin-categories'],
    queryFn: () => apiRequest('/admin/categories/'),
  })

  const products = prodRes?.results || []

  const notify = (text: string, type: 'ok' | 'err' = 'ok') => setMsg({ text, type })

  const clearStagedImages = () => {
    if (primaryImagePreview) URL.revokeObjectURL(primaryImagePreview)
    additionalImagePreviews.forEach((u) => URL.revokeObjectURL(u))
    setPrimaryImageFile(null)
    setPrimaryImagePreview(null)
    setAdditionalImageFiles([])
    setAdditionalImagePreviews([])
  }

  const validateImageFile = (file: File): string | null => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp']
    if (!allowed.includes(file.type)) return `Unsupported file type for "${file.name}". Use JPG, PNG, or WebP.`
    if (file.size > 5 * 1024 * 1024) return `"${file.name}" exceeds the 5 MB image limit.`
    return null
  }

  const handleSelectPrimaryImage = (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    const err = validateImageFile(file)
    if (err) {
      notify(err, 'err')
      return
    }
    if (primaryImagePreview) URL.revokeObjectURL(primaryImagePreview)
    setPrimaryImageFile(file)
    setPrimaryImagePreview(URL.createObjectURL(file))
  }

  const handleSelectAdditionalImages = (files: FileList | null) => {
    if (!files?.length) return
    const validFiles: File[] = []
    const validPreviews: string[] = []
    for (let i = 0; i < files.length; i++) {
      const f = files[i]
      const err = validateImageFile(f)
      if (err) {
        notify(err, 'err')
        continue
      }
      validFiles.push(f)
      validPreviews.push(URL.createObjectURL(f))
    }
    if (validFiles.length) {
      setAdditionalImageFiles((prev) => [...prev, ...validFiles])
      setAdditionalImagePreviews((prev) => [...prev, ...validPreviews])
    }
  }

  const removeAdditionalStagedImage = (index: number) => {
    setAdditionalImageFiles((prev) => prev.filter((_, idx) => idx !== index))
    setAdditionalImagePreviews((prev) => {
      const target = prev[index]
      if (target) URL.revokeObjectURL(target)
      return prev.filter((_, idx) => idx !== index)
    })
  }

  const openCreate = () => {
    clearStagedImages()
    setForm({ ...EMPTY_FORM, category: String(categories[0]?.id || '') })
    setEditingProduct(null)
    setModalMode('create')
  }

  const openProductDetail = async (id: number, mode: 'edit' | 'view') => {
    try {
      const detail = await apiRequest(`/admin/products/${id}/`)
      setEditingProduct(detail)
      setForm({
        id: detail.id,
        title: detail.title || '',
        slug: detail.slug || '',
        sku: detail.sku || '',
        category: String(detail.category || ''),
        short_description: detail.short_description || '',
        description: detail.description || '',
        whats_included_text: Array.isArray(detail.whats_included) ? detail.whats_included.join('\n') : '',
        regular_price: detail.regular_price != null ? String(detail.regular_price) : '',
        discount_price: detail.discount_price ? String(detail.discount_price) : '',
        is_quotation_only: Boolean(detail.is_quotation_only),
        catalogue_segment: detail.catalogue_segment || 'STANDARD',
        stock_quantity: String(detail.stock_quantity ?? 0),
        low_stock_threshold: String(detail.low_stock_threshold ?? 5),
        weight_grams: String(detail.weight_grams ?? 850),
        length_cm: String(detail.length_cm ?? 30),
        breadth_cm: String(detail.breadth_cm ?? 25),
        height_cm: String(detail.height_cm ?? 12),
        is_active: Boolean(detail.is_active),
        is_featured: Boolean(detail.is_featured),
        is_bestseller: Boolean(detail.is_bestseller),
        is_seasonal: Boolean(detail.is_seasonal),
        seo_title: detail.seo_title || '',
        seo_description: detail.seo_description || '',
      })
      setModalMode(mode)
    } catch (err: any) {
      notify(err.message, 'err')
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.is_quotation_only && !form.regular_price) {
      notify('Please provide a regular price or mark this product as Quotation Only.', 'err')
      return
    }
    if (!form.is_quotation_only && form.discount_price && parseFloat(form.discount_price) >= parseFloat(form.regular_price)) {
      notify('Discounted price must be lower than the regular price.', 'err')
      return
    }
    if (modalMode === 'create' && !primaryImageFile) {
      notify('Please upload a mandatory Primary Product Image before creating the product.', 'err')
      return
    }
    setSaving(true)
    try {
      const { whats_included_text, ...restForm } = form
      const whatsIncluded = whats_included_text
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
      const payload = {
        ...restForm,
        whats_included: whatsIncluded,
        category: Number(form.category || categories[0]?.id),
        regular_price: form.is_quotation_only ? null : form.regular_price,
        discount_price: form.is_quotation_only ? null : (form.discount_price ? form.discount_price : null),
        stock_quantity: Math.max(0, Number(form.stock_quantity)),
        low_stock_threshold: Math.max(0, Number(form.low_stock_threshold)),
        weight_grams: Math.max(10, Number(form.weight_grams || 850)),
        is_demo: false,
      }
      if (modalMode === 'edit' && form.id) {
        const updated = await apiRequest(`/admin/products/${form.id}/`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
        notify(`Saved changes to "${updated.title}". Storefront updated immediately.`)
        const refreshed = await apiRequest(`/admin/products/${form.id}/`)
        setEditingProduct(refreshed)
      } else {
        const created = await apiRequest('/admin/products/', {
          method: 'POST',
          body: JSON.stringify({ ...payload, is_active: false }),
        })
        try {
          if (primaryImageFile) {
            const primaryFd = new FormData()
            primaryFd.append('image', primaryImageFile)
            primaryFd.append('alt_text', created.title)
            primaryFd.append('is_featured', 'true')
            await apiRequest(`/admin/products/${created.id}/images/`, {
              method: 'POST',
              body: primaryFd,
              isFormData: true,
            })
          }
        } catch (uploadErr) {
          await apiRequest(`/admin/products/${created.id}/`, { method: 'DELETE' }).catch(() => null)
          throw uploadErr
        }
        if (payload.is_active) {
          await apiRequest(`/admin/products/${created.id}/`, {
            method: 'PATCH',
            body: JSON.stringify({ is_active: true }),
          })
        }
        const failedExtras: string[] = []
        let extraUploaded = 0
        for (const extraFile of additionalImageFiles) {
          try {
            const extraFd = new FormData()
            extraFd.append('image', extraFile)
            extraFd.append('alt_text', created.title)
            extraFd.append('is_featured', 'false')
            await apiRequest(`/admin/products/${created.id}/images/`, {
              method: 'POST',
              body: extraFd,
              isFormData: true,
            })
            extraUploaded += 1
          } catch {
            failedExtras.push(extraFile.name)
          }
        }
        const uploadedCount = (primaryImageFile ? 1 : 0) + extraUploaded
        clearStagedImages()
        if (failedExtras.length > 0) {
          notify(
            `Created "${created.title}" with ${uploadedCount} image(s), but failed to upload: ${failedExtras.join(', ')}. You can retry below.`,
            'err'
          )
        } else {
          notify(`Created "${created.title}" with ${uploadedCount} product image${uploadedCount === 1 ? '' : 's'}.`)
        }
        triggerUploadCelebration(
          payload.is_active ? 'Product Published & Uploaded' : 'Draft Product Created',
          payload.is_active
            ? `"${created.title}" is now live with ${uploadedCount} product photo${uploadedCount === 1 ? '' : 's'}.`
            : `"${created.title}" was saved as a Draft with ${uploadedCount} product photo${uploadedCount === 1 ? '' : 's'}.`
        )
        const refreshed = await apiRequest(`/admin/products/${created.id}/`)
        setEditingProduct(refreshed)
        setForm((prev) => ({ ...prev, id: created.id }))
        setModalMode('edit')
      }
      invalidateCatalogueCaches()
    } catch (err: any) {
      notify(err.message, 'err')
    } finally {
      setSaving(false)
    }
  }

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files?.length || !editingProduct?.id) return
    setUploading(true)
    try {
      for (let i = 0; i < files.length; i++) {
        const fd = new FormData()
        fd.append('image', files[i])
        fd.append('alt_text', editingProduct.title)
        if (i === 0 && (!editingProduct.images || editingProduct.images.length === 0)) {
          fd.append('is_featured', 'true')
        }
        await apiRequest(`/admin/products/${editingProduct.id}/images/`, {
          method: 'POST',
          body: fd,
          isFormData: true,
        })
      }
      const refreshed = await apiRequest(`/admin/products/${editingProduct.id}/`)
      setEditingProduct(refreshed)
      invalidateCatalogueCaches()
      notify('Uploaded product photography successfully.')
      triggerUploadCelebration(
        'Images Uploaded Successfully',
        `${files.length} image${files.length === 1 ? '' : 's'} added to "${editingProduct.title}".`
      )
    } catch (err: any) {
      notify(err.message, 'err')
    } finally {
      setUploading(false)
    }
  }

  const setPrimaryImage = async (imgId: number) => {
    if (!editingProduct?.id) return
    const ids = (editingProduct.images || []).map((x: any) => x.id)
    await apiRequest(`/admin/products/${editingProduct.id}/images/reorder/`, {
      method: 'POST',
      body: JSON.stringify({ image_ids: ids, featured_id: imgId }),
    })
    const refreshed = await apiRequest(`/admin/products/${editingProduct.id}/`)
    setEditingProduct(refreshed)
    invalidateCatalogueCaches()
    notify('Updated primary product image.')
  }

  const deleteImage = async (imgId: number) => {
    if (!editingProduct?.id) return
    await apiRequest(`/admin/products/${editingProduct.id}/images/${imgId}/`, { method: 'DELETE' })
    const refreshed = await apiRequest(`/admin/products/${editingProduct.id}/`)
    setEditingProduct(refreshed)
    invalidateCatalogueCaches()
    notify('Removed product image.')
  }

  const updateImageAltText = async (imgId: number, altText: string) => {
    if (!editingProduct?.id) return
    try {
      await apiRequest(`/admin/products/${editingProduct.id}/images/${imgId}/`, {
        method: 'PATCH',
        body: JSON.stringify({ alt_text: altText }),
      })
      setEditingProduct((prev: any) =>
        prev
          ? {
              ...prev,
              images: (prev.images || []).map((im: any) =>
                im.id === imgId ? { ...im, alt_text: altText } : im
              ),
            }
          : prev
      )
      notify('Updated image alt text.')
    } catch (err: any) {
      notify(err.message || 'Could not update alt text.', 'err')
    }
  }

  const togglePublish = async (id: number) => {
    const res = await apiRequest(`/admin/products/${id}/publish/`, { method: 'POST' })
    notify(res.is_active ? 'Product published to storefront.' : 'Product unpublished (saved as Draft).')
    invalidateCatalogueCaches()
  }

  const duplicateProduct = async (id: number) => {
    const clone = await apiRequest(`/admin/products/${id}/duplicate/`, { method: 'POST' })
    notify(`Duplicated as "${clone.title}" (Draft).`)
    invalidateCatalogueCaches()
  }

  const toggleArchive = async (id: number) => {
    const res = await apiRequest(`/admin/products/${id}/archive/`, { method: 'POST' })
    notify(res.is_archived ? 'Product archived.' : 'Product restored.')
    invalidateCatalogueCaches()
  }

  const safeDelete = async (p: any) => {
    if (!window.confirm(`Delete "${p.title}"? If it appears in historical orders, it will be safely archived instead of permanently deleted.`)) return
    try {
      const res = await apiRequest(`/admin/products/${p.id}/`, { method: 'DELETE' })
      notify(res.message || 'Product removed.')
      invalidateCatalogueCaches()
    } catch (err: any) {
      notify(err.message, 'err')
    }
  }

  const runBulkAction = async (action: 'publish' | 'unpublish' | 'archive' | 'restore') => {
    if (!selectedIds.length) return
    await apiRequest('/admin/products/bulk-action/', {
      method: 'POST',
      body: JSON.stringify({ product_ids: selectedIds, action }),
    })
    notify(`Applied "${action}" to ${selectedIds.length} products.`)
    setSelectedIds([])
    invalidateCatalogueCaches()
  }

  const discountPct =
    form.regular_price && form.discount_price && parseFloat(form.regular_price) > parseFloat(form.discount_price)
      ? Math.round((1 - parseFloat(form.discount_price) / parseFloat(form.regular_price)) * 100)
      : 0

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-luxury text-3xl text-[#252E17]">Products Catalogue</h1>
          <p className="text-xs text-[#6B645A]">Add, edit, upload photography, publish, archive, or safely delete products—live on your storefront instantly.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`${getApiBase()}/admin/products/export-csv/`} target="_blank" rel="noreferrer" className="border border-[#39451F] text-[#39451F] px-4 py-2 text-xs uppercase tracking-wider inline-flex items-center gap-1.5">
            <Download className="w-4 h-4" /> Export CSV
          </a>
          <button onClick={openCreate} className="btn-olive px-5 py-2 text-xs uppercase tracking-wider inline-flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> Add Product
          </button>
        </div>
      </div>

      <AnimatePresence>
        {uploadCelebration && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setUploadCelebration(null)}
            className="fixed inset-0 z-[70] bg-[#252E17]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.86, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 10 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#FAF6ED] border border-[#C6A46B] rounded-2xl shadow-2xl max-w-sm w-full p-7 text-center relative overflow-hidden"
            >
              <div className="relative mx-auto w-16 h-16 flex items-center justify-center mb-4">
                <motion.span
                  initial={{ scale: 0.7, opacity: 0.8 }}
                  animate={{ scale: 1.55, opacity: 0 }}
                  transition={{ duration: 1.1, repeat: Infinity, ease: 'easeOut' }}
                  className="absolute inset-0 rounded-full border-2 border-[#C6A46B]"
                />
                <motion.div
                  initial={{ scale: 0, rotate: -20 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 18, delay: 0.08 }}
                  className="w-16 h-16 rounded-full bg-[#39451F] text-[#FAF6ED] flex items-center justify-center shadow-lg"
                >
                  <Check className="w-8 h-8 stroke-[2.5]" />
                </motion.div>
              </div>
              <p className="text-[10px] uppercase tracking-[0.25em] text-[#C6A46B] inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Upload Complete
              </p>
              <h3 className="font-serif-luxury text-2xl text-[#252E17] mt-1">{uploadCelebration.title}</h3>
              <p className="text-xs text-[#6B645A] mt-1.5 leading-relaxed">{uploadCelebration.subtitle}</p>
              <motion.div
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: 2.7, ease: 'linear' }}
                className="origin-left h-1 bg-[#C6A46B] mt-5 rounded-full"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {msg && (
        <div className={`p-3 text-xs border flex items-center justify-between ${msg.type === 'err' ? 'bg-red-50 border-red-200 text-red-800' : 'bg-[#FAF6ED] border-[#C6A46B] text-[#252E17]'}`}>
          <span>{msg.text}</span>
          <button onClick={() => setMsg(null)}><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Search, Filter & Bulk Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="Search by name or SKU..."
            className="bg-white border border-[#EDE2D2] px-3.5 py-2 text-xs w-64"
          />
          <select
            aria-label="Filter by catalogue segment"
            value={segmentFilter}
            onChange={(e) => { setSegmentFilter(e.target.value); setPage(1) }}
            className="bg-white border border-[#EDE2D2] px-3 py-2 text-xs"
          >
            <option value="">All Segments</option>
            <option value="STANDARD">Standard Storefront</option>
            <option value="WEDDING">Wedding Catalogue</option>
            <option value="CORPORATE">Corporate Catalogue</option>
            <option value="EVENT_HOSPITALITY">Event &amp; Hospitality (Unpublished)</option>
          </select>
          <select
            aria-label="Filter by archive status"
            value={archivedFilter}
            onChange={(e) => { setArchivedFilter(e.target.value); setPage(1) }}
            className="bg-white border border-[#EDE2D2] px-3 py-2 text-xs"
          >
            <option value="false">Active &amp; Drafts</option>
            <option value="true">Archived Only</option>
            <option value="">All Products</option>
          </select>
        </div>

        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-[#39451F]">{selectedIds.length} selected:</span>
            <button onClick={() => runBulkAction('publish')} className="px-3 py-1.5 bg-[#39451F] text-white">Publish</button>
            <button onClick={() => runBulkAction('unpublish')} className="px-3 py-1.5 border border-[#EDE2D2] bg-white">Unpublish</button>
            <button onClick={() => runBulkAction('archive')} className="px-3 py-1.5 border border-[#EDE2D2] bg-white">Archive</button>
          </div>
        )}
      </div>

      {/* Products Table */}
      <div className="bg-white border border-[#EDE2D2] overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FAF6ED] border-b border-[#EDE2D2] uppercase text-[#6B645A]">
            <tr>
              <th className="p-3 w-8">
                <input
                  type="checkbox"
                  checked={products.length > 0 && selectedIds.length === products.length}
                  onChange={(e) => setSelectedIds(e.target.checked ? products.map((p: any) => p.id) : [])}
                />
              </th>
              <th className="p-3">Product</th>
              <th className="p-3">SKU</th>
              <th className="p-3">Category</th>
              <th className="p-3 text-right">Price</th>
              <th className="p-3 text-right">Stock</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDE2D2]">
            {isLoading ? (
              <tr><td colSpan={8} className="p-8 text-center text-[#929D79]">Loading products...</td></tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-12 text-center space-y-3">
                  <p className="font-serif-luxury text-2xl text-[#252E17]">No products in your catalogue yet</p>
                  <p className="text-xs text-[#6B645A]">Click &ldquo;Add Product&rdquo; above to upload your first luxury hamper or gift item.</p>
                </td>
              </tr>
            ) : (
              products.map((p: any) => (
                <tr key={p.id} className="hover:bg-[#FAF6ED]/50">
                  <td className="p-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(p.id)}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id)
                        )
                      }
                    />
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={resolveMediaUrl(p.primary_image)}
                        alt={p.title}
                        onError={(e) => {
                          const t = e.currentTarget
                          if (!t.dataset.fallbackApplied) {
                            t.dataset.fallbackApplied = '1'
                            t.src = '/images/hero-bg.webp'
                          }
                        }}
                        className="w-11 h-11 rounded-md object-cover border border-[#EDE2D2] shrink-0"
                      />
                      <div>
                        <p className="font-medium text-[#252E17]">{p.title}</p>
                        {p.discount_percent > 0 && (
                          <span className="text-[10px] text-[#39451F]">Save {p.discount_percent}%</span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="p-3 font-mono">{p.sku}</td>
                  <td className="p-3">{p.category_name}</td>
                  <td className="p-3 text-right font-semibold">{p.is_quotation_only || p.effective_price == null ? <span className="text-[#9A7B3B]">On Request</span> : formatINR(p.effective_price)}</td>
                  <td className={`p-3 text-right font-semibold ${p.stock_quantity <= p.low_stock_threshold ? 'text-red-700' : ''}`}>
                    {p.stock_quantity}
                  </td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                      p.is_archived
                        ? 'bg-gray-200 text-gray-700'
                        : p.is_active
                        ? 'bg-[#39451F]/15 text-[#39451F]'
                        : 'bg-amber-100 text-amber-800'
                    }`}>
                      {p.is_archived ? 'Archived' : p.is_active ? 'Published' : 'Draft'}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button onClick={() => openProductDetail(p.id, 'view')} title="View" className="p-1 text-[#6B645A] hover:text-[#252E17]"><Eye className="w-4 h-4" /></button>
                      <button onClick={() => openProductDetail(p.id, 'edit')} title="Edit" className="p-1 text-[#39451F] hover:text-[#252E17]"><Edit3 className="w-4 h-4" /></button>
                      <button onClick={() => togglePublish(p.id)} title={p.is_active ? 'Unpublish' : 'Publish'} className="p-1 text-[#C6A46B] hover:text-[#252E17]"><Globe className="w-4 h-4" /></button>
                      <button onClick={() => duplicateProduct(p.id)} title="Duplicate" className="p-1 text-[#6B645A] hover:text-[#252E17]"><Copy className="w-4 h-4" /></button>
                      <button onClick={() => toggleArchive(p.id)} title={p.is_archived ? 'Restore' : 'Archive'} className="p-1 text-[#6B645A] hover:text-[#252E17]"><Archive className="w-4 h-4" /></button>
                      <button onClick={() => safeDelete(p)} title="Delete Safely" className="p-1 text-red-600 hover:text-red-800"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {prodRes && (prodRes.next || prodRes.previous) && (
        <div className="flex justify-end gap-2 text-xs">
          <button disabled={!prodRes.previous} onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-3 py-1.5 border border-[#EDE2D2] bg-white disabled:opacity-40">Previous</button>
          <span className="px-3 py-1.5">Page {page}</span>
          <button disabled={!prodRes.next} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 border border-[#EDE2D2] bg-white disabled:opacity-40">Next</button>
        </div>
      )}

      {/* Create / Edit / View Product Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-[#FAF6ED] w-full max-w-4xl my-8 rounded-xl border border-[#C6A46B]/40 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#252E17] text-[#FAF6ED] flex items-center justify-between">
              <h2 className="font-serif-luxury text-2xl">
                {modalMode === 'create' ? 'Add New Product' : modalMode === 'edit' ? `Edit Product — ${form.title}` : `Product Overview — ${form.title}`}
              </h2>
              <button onClick={() => setModalMode(null)} aria-label="Close"><X className="w-5 h-5" /></button>
            </div>

            {modalMode === 'view' && editingProduct ? (
              <div className="p-6 space-y-5 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <img src={resolveMediaUrl(editingProduct.primary_image)} alt={editingProduct.title} className="w-full aspect-square object-cover rounded-xl border border-[#EDE2D2]" />
                  <div className="md:col-span-2 space-y-2">
                    <p className="text-lg font-serif-luxury font-semibold text-[#252E17]">{editingProduct.title}</p>
                    <p><strong>SKU:</strong> {editingProduct.sku} · <strong>Category:</strong> {editingProduct.category_name}</p>
                    <p><strong>Regular Price:</strong> {editingProduct.is_quotation_only || editingProduct.regular_price == null ? 'Pricing on Request' : formatINR(editingProduct.regular_price)} {editingProduct.discount_price ? `· Sale: ${formatINR(editingProduct.discount_price)}` : ''}</p>
                    <p><strong>Stock:</strong> {editingProduct.stock_quantity} (Low alert: {editingProduct.low_stock_threshold})</p>
                    <p><strong>Dimensions:</strong> {editingProduct.weight_grams}g · {editingProduct.length_cm} × {editingProduct.breadth_cm} × {editingProduct.height_cm} cm</p>
                    <p className="text-[#6B645A] pt-2">{editingProduct.description}</p>
                    {Array.isArray(editingProduct.whats_included) && editingProduct.whats_included.length > 0 && (
                      <div className="pt-2">
                        <p className="font-semibold text-[#252E17] mb-1">What&apos;s Included:</p>
                        <ul className="list-disc list-inside text-[#6B645A] space-y-0.5">
                          {editingProduct.whats_included.map((item: string, idx: number) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div className="pt-4 flex gap-2">
                      <button onClick={() => setModalMode('edit')} className="btn-olive px-5 py-2 text-xs uppercase tracking-wider">Edit This Product</button>
                      <button onClick={() => setModalMode(null)} className="border border-[#39451F] px-5 py-2 text-xs uppercase tracking-wider">Close</button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSave} className="p-6 space-y-6 text-xs">
                {/* Basic Info */}
                <fieldset className="bg-white border border-[#EDE2D2] p-5 rounded-lg space-y-4">
                  <legend className="px-2 font-semibold uppercase tracking-widest text-[#39451F]">Basic Information</legend>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="product-title" className="block font-medium text-[#252E17] mb-1">Product Name *</label>
                      <input
                        id="product-title"
                        data-testid="product-title-input"
                        required
                        value={form.title}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            title: e.target.value,
                            slug: modalMode === 'create' ? e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : f.slug,
                          }))
                        }
                        className="w-full border border-[#EDE2D2] px-3 py-2 rounded-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="product-slug" className="block font-medium text-[#252E17] mb-1">URL Slug *</label>
                      <input id="product-slug" data-testid="product-slug-input" required value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2 rounded-xs font-mono" />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label htmlFor="product-sku" className="block font-medium text-[#252E17]">Unique SKU *</label>
                        <button
                          type="button"
                          onClick={() => {
                            const prefix = (form.title || 'PRD').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'PRD'
                            const rand = Math.random().toString(36).slice(2, 6).toUpperCase()
                            setForm((f) => ({ ...f, sku: `MLI-${prefix}-${rand}` }))
                          }}
                          className="text-[10px] uppercase tracking-wider text-[#39451F] hover:text-[#C6A46B] underline"
                        >
                          Auto-generate
                        </button>
                      </div>
                      <input id="product-sku" data-testid="product-sku-input" required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })} className="w-full border border-[#EDE2D2] px-3 py-2 rounded-xs font-mono" />
                    </div>
                    <div>
                      <label htmlFor="product-category" className="block font-medium text-[#252E17] mb-1">Category *</label>
                      <select id="product-category" data-testid="product-category-select" required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2 rounded-xs bg-white">
                        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="product-short-description" className="block font-medium text-[#252E17] mb-1">Short Description</label>
                    <input id="product-short-description" data-testid="product-short-description-input" value={form.short_description} onChange={(e) => setForm({ ...form, short_description: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2 rounded-xs" />
                  </div>
                  <div>
                    <label htmlFor="product-description" className="block font-medium text-[#252E17] mb-1">Full Description *</label>
                    <textarea id="product-description" data-testid="product-description-input" required rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2 rounded-xs" />
                  </div>
                  <div>
                    <label htmlFor="product-whats-included" className="block font-medium text-[#252E17] mb-1">What&apos;s Included <span className="font-normal text-[#6B645A]">(one item per line — displayed on Wedding, Corporate &amp; Product pages)</span></label>
                    <textarea
                      id="product-whats-included"
                      data-testid="product-whats-included-input"
                      rows={4}
                      value={form.whats_included_text}
                      onChange={(e) => setForm({ ...form, whats_included_text: e.target.value })}
                      placeholder={'Satin scrunchie\nCompact mirror\nMini scented candle\nChocolate\nPersonalised bridesmaid note'}
                      className="w-full border border-[#EDE2D2] px-3 py-2 rounded-xs"
                    />
                  </div>
                </fieldset>

                {/* Pricing & Inventory */}
                <fieldset className="bg-white border border-[#EDE2D2] p-5 rounded-lg space-y-4">
                  <legend className="px-2 font-semibold uppercase tracking-widest text-[#39451F]">Pricing &amp; Inventory</legend>
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-2 border-b border-[#EDE2D2]">
                    <label className="flex items-center gap-2 cursor-pointer font-medium text-[#252E17]">
                      <input
                        type="checkbox"
                        checked={form.is_quotation_only}
                        onChange={(e) => setForm({ ...form, is_quotation_only: e.target.checked, regular_price: e.target.checked ? '' : form.regular_price, discount_price: e.target.checked ? '' : form.discount_price })}
                        className="accent-[#39451F]"
                      />
                      Quotation-Only Product (Custom Pricing — No Online Checkout)
                    </label>
                    <div className="flex items-center gap-2">
                      <label htmlFor="product-catalogue-segment" className="font-medium text-[#252E17]">Catalogue Segment:</label>
                      <select
                        id="product-catalogue-segment"
                        data-testid="product-catalogue-segment-select"
                        value={form.catalogue_segment}
                        onChange={(e) => setForm({ ...form, catalogue_segment: e.target.value })}
                        className="border border-[#EDE2D2] px-3 py-1.5 bg-white"
                      >
                        <option value="STANDARD">Standard Storefront</option>
                        <option value="WEDDING">Wedding Catalogue</option>
                        <option value="CORPORATE">Corporate Catalogue</option>
                        <option value="EVENT_HOSPITALITY">Event &amp; Hospitality Catalogue (Unpublished)</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div>
                      <label htmlFor="product-regular-price" className="block font-medium text-[#252E17] mb-1">Regular Price (₹){form.is_quotation_only ? '' : ' *'}</label>
                      <input id="product-regular-price" data-testid="product-regular-price-input" required={!form.is_quotation_only} disabled={form.is_quotation_only} type="number" step="0.01" min="1" placeholder={form.is_quotation_only ? 'Price on Request' : ''} value={form.regular_price} onChange={(e) => setForm({ ...form, regular_price: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2 disabled:bg-[#FAF6ED] disabled:text-[#929D79]" />
                    </div>
                    <div>
                      <label htmlFor="product-discount-price" className="block font-medium text-[#252E17] mb-1">Discounted Price (₹)</label>
                      <input id="product-discount-price" data-testid="product-discount-price-input" disabled={form.is_quotation_only} type="number" step="0.01" min="1" value={form.discount_price} onChange={(e) => setForm({ ...form, discount_price: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2 disabled:bg-[#FAF6ED]" />
                      {!form.is_quotation_only && discountPct > 0 && <p className="text-[11px] text-[#39451F] mt-1 font-medium">Discount: {discountPct}% off</p>}
                    </div>
                    <div>
                      <label htmlFor="product-stock-quantity" className="block font-medium text-[#252E17] mb-1">Available Stock *</label>
                      <input id="product-stock-quantity" data-testid="product-stock-quantity-input" required type="number" min="0" value={form.stock_quantity} onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" />
                    </div>
                    <div>
                      <label htmlFor="product-low-stock-threshold" className="block font-medium text-[#252E17] mb-1">Low-Stock Threshold</label>
                      <input id="product-low-stock-threshold" data-testid="product-low-stock-threshold-input" type="number" min="0" value={form.low_stock_threshold} onChange={(e) => setForm({ ...form, low_stock_threshold: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" />
                    </div>
                  </div>
                </fieldset>

                {/* Shipping Dimensions */}
                <fieldset className="bg-white border border-[#EDE2D2] p-5 rounded-lg">
                  <legend className="px-2 font-semibold uppercase tracking-widest text-[#39451F]">Shipping Dimensions (Shiprocket)</legend>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div>
                      <label className="block font-medium text-[#252E17] mb-1">Weight (grams)</label>
                      <input type="number" min="10" value={form.weight_grams} onChange={(e) => setForm({ ...form, weight_grams: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" />
                    </div>
                    <div>
                      <label className="block font-medium text-[#252E17] mb-1">Length (cm)</label>
                      <input type="number" step="0.1" min="1" value={form.length_cm} onChange={(e) => setForm({ ...form, length_cm: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" />
                    </div>
                    <div>
                      <label className="block font-medium text-[#252E17] mb-1">Breadth (cm)</label>
                      <input type="number" step="0.1" min="1" value={form.breadth_cm} onChange={(e) => setForm({ ...form, breadth_cm: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" />
                    </div>
                    <div>
                      <label className="block font-medium text-[#252E17] mb-1">Height (cm)</label>
                      <input type="number" step="0.1" min="1" value={form.height_cm} onChange={(e) => setForm({ ...form, height_cm: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" />
                    </div>
                  </div>
                </fieldset>

                {/* Visibility */}
                <fieldset className="bg-white border border-[#EDE2D2] p-5 rounded-lg flex flex-wrap gap-6">
                  <legend className="px-2 font-semibold uppercase tracking-widest text-[#39451F]">Visibility &amp; Merchandising</legend>
                  <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="accent-[#39451F]" /> Published (Visible on Storefront)</label>
                  <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} className="accent-[#39451F]" /> Featured Product</label>
                  <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={form.is_bestseller} onChange={(e) => setForm({ ...form, is_bestseller: e.target.checked })} className="accent-[#39451F]" /> Bestseller</label>
                  <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={form.is_seasonal} onChange={(e) => setForm({ ...form, is_seasonal: e.target.checked })} className="accent-[#39451F]" /> Seasonal Collection</label>
                </fieldset>

                {/* SEO & Search Metadata */}
                <fieldset className="bg-white border border-[#EDE2D2] p-5 rounded-lg space-y-3">
                  <legend className="px-2 font-semibold uppercase tracking-widest text-[#39451F]">SEO &amp; Search Metadata (Optional)</legend>
                  <p className="text-[11px] text-[#6B645A]">Leave blank to auto-generate clean search titles and descriptions from your product name and summary.</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="product-seo-title" className="block font-medium text-[#252E17] mb-1">SEO Title</label>
                      <input
                        id="product-seo-title"
                        value={form.seo_title}
                        onChange={(e) => setForm({ ...form, seo_title: e.target.value })}
                        placeholder={form.title ? `${form.title} | Mrida Living India` : 'Auto-defaults to product title'}
                        className="w-full border border-[#EDE2D2] px-3 py-2 rounded-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-[#252E17] mb-1">Canonical URL Preview</label>
                      <p className="border border-[#EDE2D2] bg-[#FAF6ED] px-3 py-2 rounded-xs font-mono text-[11px] text-[#6B645A] truncate">
                        {SITE_URL}/product/{form.slug || 'product-slug'}
                      </p>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="product-seo-description" className="block font-medium text-[#252E17] mb-1">SEO Meta Description</label>
                    <textarea
                      id="product-seo-description"
                      rows={2}
                      value={form.seo_description}
                      onChange={(e) => setForm({ ...form, seo_description: e.target.value })}
                      placeholder="Concise search snippet (120–160 characters) describing this hamper..."
                      className="w-full border border-[#EDE2D2] px-3 py-2 rounded-xs"
                    />
                  </div>
                </fieldset>

                {/* Product Photography Upload (1 Mandatory Primary + Optional Additional Images on Creation) */}
                {modalMode === 'create' && (
                  <fieldset className="bg-white border border-[#EDE2D2] p-5 rounded-lg space-y-5">
                    <legend className="px-2 font-semibold uppercase tracking-widest text-[#39451F]">Product Photography</legend>

                    <div className="space-y-2">
                      <label className="block font-medium text-[#252E17]">
                        Primary Product Image <span className="text-red-600">*</span>{' '}
                        <span className="font-normal text-[#6B645A]">(Mandatory · JPG, PNG, WebP · max 5 MB)</span>
                      </label>
                      <div
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault()
                          handleSelectPrimaryImage(e.dataTransfer.files)
                        }}
                        onClick={() => primaryFileInputRef.current?.click()}
                        className="border-2 border-dashed border-[#39451F]/50 bg-[#FAF6ED] p-5 text-center rounded-lg cursor-pointer hover:bg-[#F3ECE0] transition"
                      >
                        {primaryImagePreview ? (
                          <div className="flex flex-col sm:flex-row items-center gap-4 text-left">
                            <img src={primaryImagePreview} alt="Primary preview" className="w-24 h-24 object-cover rounded-lg border border-[#C6A46B] shrink-0" />
                            <div className="space-y-1">
                              <p className="font-semibold text-[#252E17]">{primaryImageFile?.name}</p>
                              <p className="text-[11px] text-[#39451F]">Primary cover photo selected · Click here to replace</p>
                            </div>
                          </div>
                        ) : (
                          <>
                            <Upload className="w-6 h-6 mx-auto text-[#39451F] mb-1.5" />
                            <p className="font-medium text-[#252E17]">Click or drag &amp; drop to upload Primary Product Image *</p>
                          </>
                        )}
                        <input
                          ref={primaryFileInputRef}
                          data-testid="primary-image-input"
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => handleSelectPrimaryImage(e.target.files)}
                          className="hidden"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="block font-medium text-[#252E17]">
                          Additional Gallery Images <span className="font-normal text-[#6B645A]">(Optional · multiple allowed)</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => additionalFileInputRef.current?.click()}
                          className="px-3 py-1.5 border border-[#39451F] text-[#39451F] rounded-xs text-[11px] uppercase tracking-wider hover:bg-[#39451F] hover:text-white transition"
                        >
                          + Add Images
                        </button>
                      </div>
                      <input
                        ref={additionalFileInputRef}
                        data-testid="additional-images-input"
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => handleSelectAdditionalImages(e.target.files)}
                        className="hidden"
                      />
                      {additionalImagePreviews.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                          {additionalImagePreviews.map((url, idx) => (
                            <div key={url} className="relative border border-[#EDE2D2] rounded-lg overflow-hidden bg-[#FAF6ED]">
                              <img src={url} alt={`Additional ${idx + 1}`} className="w-full aspect-square object-cover" />
                              <button
                                type="button"
                                onClick={() => removeAdditionalStagedImage(idx)}
                                className="absolute top-1.5 right-1.5 bg-white/90 text-red-600 p-1 rounded-full shadow hover:bg-red-600 hover:text-white"
                                title="Remove image"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </fieldset>
                )}

                {/* Product Photography Manager (edit mode) */}
                {modalMode === 'edit' && editingProduct?.id && (
                  <fieldset className="bg-white border border-[#EDE2D2] p-5 rounded-lg space-y-4">
                    <legend className="px-2 font-semibold uppercase tracking-widest text-[#39451F]">Product Photography</legend>
                    <div
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault()
                        handleUploadFiles(e.dataTransfer.files)
                      }}
                      onClick={() => fileInputRef.current?.click()}
                      className="border-2 border-dashed border-[#C6A46B] bg-[#FAF6ED] p-6 text-center rounded-lg cursor-pointer hover:bg-[#F3ECE0] transition"
                    >
                      <Upload className="w-6 h-6 mx-auto text-[#39451F] mb-1.5" />
                      <p className="font-medium text-[#252E17]">{uploading ? 'Uploading & validating images...' : 'Drag & drop product images here, or click to browse (JPG, PNG, WebP · max 5 MB)'}</p>
                      <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => handleUploadFiles(e.target.files)}
                        className="hidden"
                      />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {(editingProduct.images || []).map((img: any) => (
                        <div key={img.id} className="relative border border-[#EDE2D2] rounded-lg overflow-hidden bg-[#FAF6ED]">
                          <img
                            src={resolveMediaUrl(img.url)}
                            alt={img.alt_text}
                            onError={(e) => {
                              const t = e.currentTarget
                              if (!t.dataset.fallbackApplied) {
                                t.dataset.fallbackApplied = '1'
                                t.src = '/images/hero-bg.webp'
                              }
                            }}
                            className="w-full aspect-square object-cover"
                          />
                          <div className="p-2 space-y-1.5 bg-white border-t border-[#EDE2D2]">
                            <input
                              type="text"
                              defaultValue={img.alt_text || ''}
                              placeholder="Image alt text for SEO"
                              onBlur={(e) => {
                                const nextVal = e.target.value.trim()
                                if (nextVal !== (img.alt_text || '').trim()) {
                                  updateImageAltText(img.id, nextVal)
                                }
                              }}
                              className="w-full border border-[#EDE2D2] px-2 py-1 text-[10px] rounded-xs"
                              aria-label={`Alt text for image ${img.id}`}
                            />
                            <div className="flex items-center justify-between">
                              <button
                                type="button"
                                onClick={() => setPrimaryImage(img.id)}
                                className={`inline-flex items-center gap-1 text-[10px] font-medium ${img.is_featured ? 'text-[#39451F]' : 'text-[#929D79] hover:text-[#252E17]'}`}
                              >
                                <Star className={`w-3.5 h-3.5 ${img.is_featured ? 'fill-[#C6A46B] text-[#C6A46B]' : ''}`} />
                                {img.is_featured ? 'Primary' : 'Set Primary'}
                              </button>
                              <button type="button" onClick={() => deleteImage(img.id)} className="text-red-600 hover:text-red-800" title="Remove image">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </fieldset>
                )}

                <div className="flex justify-end gap-3 pt-2">
                  <button type="button" onClick={() => setModalMode(null)} className="px-5 py-2.5 border border-[#EDE2D2] bg-white uppercase tracking-wider">Cancel</button>
                  <button type="submit" disabled={saving} className="btn-olive px-7 py-2.5 uppercase tracking-wider inline-flex items-center gap-1.5 disabled:opacity-50">
                    <CheckCircle2 className="w-4 h-4" /> {saving ? 'Saving...' : modalMode === 'edit' ? 'Save Changes' : 'Create Product'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export function AdminInventoryPage() {
  const { data, refetch } = useQuery({
    queryKey: ['admin-inventory'],
    queryFn: () => apiRequest('/admin/inventory/'),
  })

  const adjust = async (productId: number, delta: number) => {
    await apiRequest('/admin/inventory/', {
      method: 'POST',
      body: JSON.stringify({ product_id: productId, quantity_delta: delta, note: 'Quick admin stock adjustment' }),
    })
    refetch()
  }

  return (
    <div className="space-y-6">
      <h1 className="font-serif-luxury text-3xl text-[#252E17]">Inventory &amp; Stock Ledger</h1>
      <div className="bg-white border border-[#EDE2D2] overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FAF6ED] border-b border-[#EDE2D2] uppercase text-[#6B645A]">
            <tr>
              <th className="p-3">SKU</th>
              <th className="p-3">Product</th>
              <th className="p-3 text-right">Stock</th>
              <th className="p-3 text-right">Adjust</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDE2D2]">
            {(data?.items || []).map((i: any) => (
              <tr key={i.id}>
                <td className="p-3 font-mono">{i.sku}</td>
                <td className="p-3">{i.title} {i.is_low_stock && <span className="ml-2 px-2 py-0.5 bg-red-100 text-red-700">LOW</span>}</td>
                <td className="p-3 text-right font-semibold">{i.stock_quantity}</td>
                <td className="p-3 text-right space-x-1.5">
                  <button onClick={() => adjust(i.id, 10)} className="px-2.5 py-1 bg-[#39451F] text-white">+10</button>
                  <button onClick={() => adjust(i.id, -1)} className="px-2.5 py-1 border border-[#EDE2D2]">-1</button>
                </td>
              </tr>
            ))}
            {!data?.items?.length && (
              <tr><td colSpan={4} className="p-8 text-center text-[#929D79]">Add products in Products Catalogue to manage stock here.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export interface CrudField {
  key: string
  label: string
  type?: 'text' | 'number' | 'textarea' | 'checkbox' | 'select'
  required?: boolean
  options?: { value: string; label: string }[]
}

export function AdminSimpleResourcePage({
  title,
  endpoint,
  columns,
  fields,
  allowCreate = false,
  allowEdit = false,
  allowDelete = false,
}: {
  title: string
  endpoint: string
  columns: { key: string; label: string }[]
  fields?: CrudField[]
  allowCreate?: boolean
  allowEdit?: boolean
  allowDelete?: boolean
}) {
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<any>(null)
  const [editingEndpoint, setEditingEndpoint] = useState<string | null>(null)
  const [formData, setFormData] = useState<Record<string, any>>({})
  const [statusMsg, setStatusMsg] = useState('')

  useEffect(() => {
    setEditing(null)
    setEditingEndpoint(null)
    setFormData({})
    setStatusMsg('')
    setPage(1)
  }, [endpoint])

  const pagedEndpoint = endpoint.includes('?') ? `${endpoint}&page=${page}` : `${endpoint}?page=${page}`
  const { data, refetch, isLoading, isError, error } = useQuery({
    queryKey: ['admin-res', endpoint, page],
    queryFn: () => apiRequest(pagedEndpoint),
    retry: false,
  })
  const rows = Array.isArray(data) ? data : data?.results || []
  const hasPagination = !Array.isArray(data) && Boolean(data?.next || data?.previous)
  const errMessage = (error as any)?.message || ''
  const isForbidden = isError && /403|permission|forbidden/i.test(errMessage)

  const openNew = () => {
    const initial: Record<string, any> = {}
    ;(fields || []).forEach((f) => {
      initial[f.key] = f.type === 'checkbox' ? true : f.options?.[0]?.value || ''
    })
    setFormData(initial)
    setEditing({ _new: true })
    setEditingEndpoint(endpoint)
  }

  const openEdit = (row: any) => {
    const initial: Record<string, any> = {}
    ;(fields || []).forEach((f) => {
      initial[f.key] = row[f.key] ?? (f.type === 'checkbox' ? false : '')
    })
    setFormData(initial)
    setEditing(row)
    setEditingEndpoint(endpoint)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingEndpoint || editingEndpoint !== endpoint) {
      setStatusMsg('Resource changed; edit cancelled safely.')
      setEditing(null)
      setEditingEndpoint(null)
      return
    }
    setStatusMsg('')
    try {
      if (editing?._new) {
        await apiRequest(editingEndpoint, { method: 'POST', body: JSON.stringify(formData) })
        setStatusMsg('Record created successfully.')
      } else if (editing?.id) {
        await apiRequest(`${editingEndpoint}${editing.id}/`, { method: 'PATCH', body: JSON.stringify(formData) })
        setStatusMsg('Record updated successfully.')
      }
      setEditing(null)
      setEditingEndpoint(null)
      refetch()
    } catch (err: any) {
      setStatusMsg(err.message)
    }
  }

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this record permanently?')) return
    try {
      await apiRequest(`${endpoint}${id}/`, { method: 'DELETE' })
      setStatusMsg('Record deleted.')
      refetch()
    } catch (err: any) {
      setStatusMsg(err.message)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif-luxury text-3xl text-[#252E17]">{title}</h1>
        {allowCreate && fields && (
          <button onClick={openNew} className="btn-olive px-4 py-2 text-xs uppercase tracking-wider inline-flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> Add New
          </button>
        )}
      </div>

      {statusMsg && <div className="p-3 bg-[#FAF6ED] border border-[#C6A46B] text-xs">{statusMsg}</div>}

      {editing && fields && (
        <form onSubmit={handleSubmit} className="bg-white border border-[#39451F] p-5 rounded-lg space-y-4 text-xs">
          <div className="flex justify-between items-center">
            <h2 className="font-serif-luxury text-xl text-[#252E17]">{editing._new ? `Add ${title}` : `Edit Record #${editing.id}`}</h2>
            <button type="button" onClick={() => setEditing(null)}><X className="w-4 h-4" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {fields.map((f) => (
              <div key={f.key} className={f.type === 'textarea' ? 'sm:col-span-2' : ''}>
                {f.type === 'checkbox' ? (
                  <label className="flex items-center gap-2 pt-4 cursor-pointer">
                    <input type="checkbox" checked={Boolean(formData[f.key])} onChange={(e) => setFormData({ ...formData, [f.key]: e.target.checked })} className="accent-[#39451F]" />
                    <span>{f.label}</span>
                  </label>
                ) : (
                  <>
                    <label className="block font-medium text-[#252E17] mb-1">{f.label}{f.required ? ' *' : ''}</label>
                    {f.type === 'textarea' ? (
                      <textarea rows={2} required={f.required} value={formData[f.key] ?? ''} onChange={(e) => setFormData({ ...formData, [f.key]: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" />
                    ) : f.type === 'select' ? (
                      <select value={formData[f.key] ?? ''} onChange={(e) => setFormData({ ...formData, [f.key]: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2 bg-white">
                        {(f.options || []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    ) : (
                      <input type={f.type || 'text'} required={f.required} value={formData[f.key] ?? ''} onChange={(e) => setFormData({ ...formData, [f.key]: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" />
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 border border-[#EDE2D2]">Cancel</button>
            <button type="submit" className="btn-olive px-5 py-2 uppercase tracking-wider">Save</button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#EDE2D2] overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FAF6ED] border-b border-[#EDE2D2] uppercase text-[#6B645A]">
            <tr>
              {columns.map((c) => <th key={c.key} className="p-3">{c.label}</th>)}
              {(allowEdit || allowDelete) && <th className="p-3 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDE2D2]">
            {rows.map((r: any, idx: number) => (
              <tr key={r.id || idx}>
                {columns.map((c) => (
                  <td key={c.key} className="p-3">{String(r[c.key] ?? '—')}</td>
                ))}
                {(allowEdit || allowDelete) && (
                  <td className="p-3 text-right space-x-2">
                    {allowEdit && fields && (
                      <button onClick={() => openEdit(r)} className="text-[#39451F] hover:underline">Edit</button>
                    )}
                    {allowDelete && (
                      <button onClick={() => handleDelete(r.id)} className="text-red-600 hover:underline">Delete</button>
                    )}
                  </td>
                )}
              </tr>
            ))}
            {isLoading ? (
              <tr><td colSpan={columns.length + (allowEdit || allowDelete ? 1 : 0)} className="p-8 text-center text-[#6B645A]">Loading {title.toLowerCase()}...</td></tr>
            ) : isForbidden ? (
              <tr><td colSpan={columns.length + (allowEdit || allowDelete ? 1 : 0)} className="p-8 text-center text-red-700">Access restricted: your staff role does not have permission to view {title}.</td></tr>
            ) : isError ? (
              <tr><td colSpan={columns.length + (allowEdit || allowDelete ? 1 : 0)} className="p-8 text-center text-red-700">Could not load {title}: {errMessage || 'Server error.'}</td></tr>
            ) : !rows.length ? (
              <tr><td colSpan={columns.length + (allowEdit || allowDelete ? 1 : 0)} className="p-8 text-center text-[#929D79]">No records yet.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {hasPagination && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#6B645A]">Showing page {page}{data?.count ? ` · ${data.count} total records` : ''}</span>
          <div className="flex gap-2">
            <button disabled={!data?.previous} onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-3 py-1.5 border border-[#EDE2D2] bg-white disabled:opacity-40">Previous</button>
            <button disabled={!data?.next} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 border border-[#EDE2D2] bg-white disabled:opacity-40">Next</button>
          </div>
        </div>
      )}
    </div>
  )
}
