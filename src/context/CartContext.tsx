
import React, { createContext, useState } from "react";
import { Alert } from "react-native";

export const CartContext = createContext<any>(null);

export default function CartProvider({ children }: any) {
  const [cartItems, setCartItems] = useState<any[]>([]);

  // ADD TO CART - Product ID + Size
  const addToCart = (product: any) => {
    if (!product.size) {
      Alert.alert("Select Size", "Please select a size");
      return;
    }



    const rawStock = product.stockBySize?.[product.size];

if (
  rawStock === undefined ||
  !Number.isFinite(Number(rawStock))
) {
  Alert.alert(
    "Stock Unavailable",
    "Please try again after stock is updated."
  );
  return;
}

if (Number(rawStock) <= 0) {
  Alert.alert("Out of Stock", "This size is unavailable");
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
          Alert.alert("Stock Limit", "No more stock available for this size");
          return prevItems;
        }

        return prevItems.map((item) =>
          item.id === product.id && item.size === product.size
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      if (Number.isFinite(availableStock) && availableStock <= 0) {
        Alert.alert("Out of Stock", "This size is unavailable");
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
        Alert.alert(
          "Stock Unavailable",
          "Please check product stock."
        );
        return item;
      }

      const availableStock = Number(rawStock);

      if (item.quantity >= availableStock) {
        Alert.alert(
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
