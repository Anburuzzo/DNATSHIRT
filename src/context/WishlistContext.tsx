import { createContext, useContext, useState } from "react";
import { AuthContext } from "./AuthContext";

export const WishlistContext = createContext<any>(null);

export default function WishlistProvider({ children }: any) {
  const { user } = useContext(AuthContext);
  const owner = user?.uid ?? "guest";
  const [list, setList] = useState<{ owner: string; items: any[] }>({ owner, items: [] });
  const wishlistItems = list.owner === owner ? list.items : [];

  const toggleWishlist = (product: any) => {
    setList(previous => {
      const items = previous.owner === owner ? previous.items : [];
      const exists = items.some(item => item.id === product.id);
      return { owner, items: exists ? items.filter(item => item.id !== product.id) : [...items, product] };
    });
  };

  const wishlistCount = wishlistItems.length;

  

  return (
    <WishlistContext.Provider
      value={{
        wishlistItems,
        wishlistCount,
        toggleWishlist,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}