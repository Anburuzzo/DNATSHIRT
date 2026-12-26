
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AuthContext } from "./AuthContext";
import React, { createContext, useState } from "react";
import { logger } from "../utils/logger";
import { mergeCartItems } from "../services/storefrontHelpers";

const GUEST_CART_KEY = "cart:v2:guest";

export const CartContext = createContext<any>(null);
import { showPremiumAlert } from "../components/PremiumDialog";

export default function CartProvider({ children }: any) {
  const {user,loading:authLoading}=React.useContext(AuthContext)
 // Guests keep their own cart; while auth is still resolving there is no key
 // yet, so nothing loads (or is added) against the wrong cart.
 const key=authLoading?"":user?.uid?"cart:v2:"+user.uid:GUEST_CART_KEY
 const [state,save]=useState<{key:string;items:any[];persist:boolean}>({key:"",items:[],persist:false})
 const cartItems=state.key===key?state.items:[]
 React.useEffect(()=>{
 let current=true
 if(!key){ save({key:"",items:[],persist:false});return }
 const parseCart=(raw:string|null)=>{
   const items=JSON.parse(raw||"[]")
   if(!Array.isArray(items))throw Error("Invalid saved cart")
   return items.filter((x:any)=>x?.id&&x.size&&Number.isSafeInteger(x.quantity)&&x.quantity>0)
 }
 const load=async()=>{
   if(key===GUEST_CART_KEY){
     const items=parseCart(await AsyncStorage.getItem(key))
     if(current)save({key,items,persist:false})
     return
   }
   // Signed in: merge any guest cart into the account cart (id + size,
   // capped at stock), persist the merged cart first, then clear the guest
   // cart so it is never merged twice.
   const [accountRaw,guestRaw]=await Promise.all([
     AsyncStorage.getItem(key),
     AsyncStorage.getItem(GUEST_CART_KEY),
   ])
   const guestItems=guestRaw?parseCart(guestRaw):[]
   const items=mergeCartItems(parseCart(accountRaw),guestItems)
   if(guestItems.length){
     await AsyncStorage.setItem(key,JSON.stringify(items))
     await AsyncStorage.removeItem(GUEST_CART_KEY)
   }
   if(current)save({key,items,persist:false})
 }
 load().catch(()=>{if(current){save({key,items:[],persist:false});showPremiumAlert("Cart unavailable","Could not restore saved items.")}})
 return ()=>{current=false}
 },[key])
 React.useEffect(()=>{
 if(state.persist&&key&&state.key===key)AsyncStorage.setItem(key,JSON.stringify(state.items)).catch(()=>logger.warn("Cart storage unavailable"))
 },[state,key])
 const setCartItems=(value:React.SetStateAction<any[]>)=>{
 if(!key||key!==state.key){showPremiumAlert("Loading your cart","Try again in a moment.");return}
 save(prev=>prev.key===key?{key,items:typeof value==="function"?value(prev.items):value,persist:true}:prev)
 }
 // ADD TO CART - Product ID + Size
  const addToCart = (product: any) => {
    if (!product.size) {
      showPremiumAlert("Select Size", "Please select a size");
      return;
    }



    const rawStock = product.stockBySize?.[product.size];

if (
  rawStock === undefined ||
  !Number.isFinite(Number(rawStock))
) {
  showPremiumAlert(
    "Stock Unavailable",
    "Please try again after stock is updated."
  );
  return;
}

if (Number(rawStock) <= 0) {
  showPremiumAlert("Out of Stock", "This size is unavailable");
  return;
}



    setCartItems((prevItems) => {
      const existingItem = prevItems.find(
        (item) =>
          item.id === product.id &&
          item.size === product.size
      );

      const availableStock = Number(
        product.stockBySize?.[product.size]
      );

      if (existingItem) {
        if (
          Number.isFinite(availableStock) &&
          existingItem.quantity >= availableStock
        ) {
          showPremiumAlert("Stock Limit", "No more stock available for this size");
          return prevItems;
        }

        return prevItems.map((item) =>
          item.id === product.id && item.size === product.size
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      if (Number.isFinite(availableStock) && availableStock <= 0) {
        showPremiumAlert("Out of Stock", "This size is unavailable");
        return prevItems;
      }

      return [
        ...prevItems,
        { ...product, quantity: 1 },
      ];
    });
  };

  // INCREASE QUANTITY
const increaseQuantity = (id: string, size: string) => {
  setCartItems((prevItems) =>
    prevItems.map((item) => {
      if (item.id !== id || item.size !== size) {
        return item;
      }

      const rawStock = item.stockBySize?.[size];

      if (
        rawStock === undefined ||
        !Number.isFinite(Number(rawStock))
      ) {
        showPremiumAlert(
          "Stock Unavailable",
          "Please check product stock."
        );
        return item;
      }

      const availableStock = Number(rawStock);

      if (item.quantity >= availableStock) {
        showPremiumAlert(
          "Stock Limit",
          `Only ${availableStock} pieces available in size ${size}.`
        );
        return item;
      }

      return {
        ...item,
        quantity: item.quantity + 1,
      };
    })
  );
};

  // DECREASE QUANTITY
  const decreaseQuantity = (id: string, size: string) => {
    setCartItems((prevItems) =>
      prevItems.map((item) =>
        item.id === id &&
        item.size === size &&
        item.quantity > 1
          ? { ...item, quantity: item.quantity - 1 }
          : item
      )
    );
  };

  // REMOVE ONE PRODUCT SIZE
  const removeItem = (id: string, size: string) => {
    setCartItems((prevItems) =>
      prevItems.filter(
        (item) => !(item.id === id && item.size === size)
      )
    );
  };

  // CLEAR CART
  const clearCart = () => {
    setCartItems([]);
  };

  // CART BADGE COUNT
  const cartCount = cartItems.reduce(
    (total, item) => total + item.quantity,
    0
  );

  return (
    <CartContext.Provider
      value={{
        cartItems,
        cartCount,
        addToCart,
        increaseQuantity,
        decreaseQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}
