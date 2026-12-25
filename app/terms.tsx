import LegalScreen from "../src/components/LegalScreen";

export default function Terms() {
  return (
    <LegalScreen
      title="Terms & Conditions"
      updated="25 December 2026"
      intro="By using the DNA app and placing an order with DNA TSHIRT, you agree to these terms."
      sections={[
        { heading: "Orders", body: "An order is confirmed once payment succeeds (or, for Cash on Delivery, once the order is placed). We may cancel an order if an item is out of stock, a price was listed incorrectly, or delivery to your address is not possible; any amount paid for a cancelled order will be refunded." },
        { heading: "Prices & payment", body: "Prices are shown in Indian Rupees (INR) and include applicable taxes unless stated otherwise. Delivery charges, if any, are shown before you place the order. Online payments are processed securely by Razorpay." },
        { heading: "Delivery", body: "Delivery times shown in the app are estimates. Please give a complete address and reachable phone number so the delivery partner can reach you. Risk in the items passes to you on delivery." },
        { heading: "Returns & refunds", body: "You can request a return from the app within the return window shown for your order, for items that are unused and in their original condition. Approved refunds are sent back to the original payment method, or as store credit for Cash on Delivery orders, within the time shown in the app." },
        { heading: "Product information", body: "We try to show colours, sizes and prints accurately, but small differences can occur due to screen settings and print batches. Please check the size guide before ordering." },
        { heading: "Your account", body: "Keep your sign-in details private and tell us through Store support if you suspect misuse. You are responsible for orders placed from your account." },
        { heading: "Sellers", body: "Some products are sold by independent sellers on DNA TSHIRT. Seller listings go through a review before they go live, and sellers are responsible for the accuracy of their listings and dispatch of their items." },
        { heading: "Contact", body: "For help with an order, a return, or these terms, contact us through Profile > Store support in the app." },
      ]}
    />
  );
}
