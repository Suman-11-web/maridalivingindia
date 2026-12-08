import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { CartItem } from '../types'

interface CartState {
  items: CartItem[]
  isDrawerOpen: boolean
  couponCode: string
  openDrawer: () => void
  closeDrawer: () => void
  addItem: (item: Omit<CartItem, 'localId'>) => void
  updateQuantity: (localId: string, quantity: number) => void
  removeItem: (localId: string) => void
  setCouponCode: (code: string) => void
  clearCart: () => void
  itemCount: () => number
  subtotal: () => number
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      isDrawerOpen: false,
      couponCode: '',
      openDrawer: () => set({ isDrawerOpen: true }),
      closeDrawer: () => set({ isDrawerOpen: false }),
      addItem: (newItem) =>
        set((state) => {
          if (newItem.item_type === 'PRODUCT') {
            const existing = state.items.find(
              (i) =>
                i.item_type === 'PRODUCT' &&
                i.product_id === newItem.product_id &&
                i.variant_id === newItem.variant_id &&
                i.packaging_id === newItem.packaging_id &&
                (i.gift_message || '') === (newItem.gift_message || '')
            )
            if (existing) {
              return {
                items: state.items.map((i) =>
                  i.localId === existing.localId
                    ? { ...i, quantity: i.quantity + newItem.quantity }
                    : i
                ),
                isDrawerOpen: true,
              }
            }
          }
          const localId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
          return {
            items: [...state.items, { ...newItem, localId }],
            isDrawerOpen: true,
          }
        }),
      updateQuantity: (localId, quantity) =>
        set((state) => ({
          items:
            quantity <= 0
              ? state.items.filter((i) => i.localId !== localId)
              : state.items.map((i) => (i.localId === localId ? { ...i, quantity } : i)),
        })),
      removeItem: (localId) =>
        set((state) => ({ items: state.items.filter((i) => i.localId !== localId) })),
      setCouponCode: (couponCode) => set({ couponCode }),
      clearCart: () => set({ items: [], couponCode: '' }),
      itemCount: () => get().items.reduce((sum, i) => sum + i.quantity, 0),
      subtotal: () =>
        get().items.reduce(
          (sum, i) => sum + (i.unit_price + (i.packaging_price || 0)) * i.quantity,
          0
        ),
    }),
    {
      name: 'mrida-guest-cart-v1',
      partialize: (state) => ({ items: state.items, couponCode: state.couponCode }),
    }
  )
)
