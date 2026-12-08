import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface WishlistState {
  productIds: number[]
  toggle: (id: number) => void
  has: (id: number) => boolean
}

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      productIds: [],
      toggle: (id) =>
        set((state) => ({
          productIds: state.productIds.includes(id)
            ? state.productIds.filter((x) => x !== id)
            : [...state.productIds, id],
        })),
      has: (id) => get().productIds.includes(id),
    }),
    { name: 'mrida-guest-wishlist-v1' }
  )
)
