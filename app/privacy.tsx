import LegalScreen from "../src/components/LegalScreen";

export default function PrivacyPolicy() {
  return (
    <LegalScreen
      title="Privacy Policy"
      updated="25 December 2026"
      intro="This policy explains what information DNA TSHIRT collects when you use the DNA app, why we collect it, and the choices you have."
      sections={[
        { heading: "Information we collect", body: "Account details such as your name, email address and sign-in provider; delivery addresses and phone number you add; your orders, wishlist and returns; messages you send to store support; and basic device information needed for app notifications and security." },
        { heading: "How we use it", body: "We use your information to create and secure your account, process and deliver orders, handle returns and refunds, respond to support messages, send order updates, and improve the app. We do not sell your personal information." },
        { heading: "Payments", body: "Online payments are processed by Razorpay. Your card, UPI or bank details are entered with the payment provider and are not stored by DNA TSHIRT. We keep only the payment status and reference needed to confirm your order." },
        { heading: "Sharing", body: "We share only what is needed with delivery partners (name, address, phone), payment providers, and the cloud services that run the app (such as Firebase for accounts, orders and notifications, and Cloudinary for product images). Sellers see the order details needed to pack and ship your items." },
        { heading: "Notifications", body: "With your permission, we send push notifications about order status and offers. You can turn notifications off anytime in your device settings." },
        { heading: "Your choices", body: "You can update your addresses in the app, ask us for a copy of your information, or request account deletion from Profile > Delete account or through Store support. We may keep order and tax records where the law requires it." },
        { heading: "Security & children", body: "We use account sign-in and access controls to protect your information. The app is not directed at children under 13, and we do not knowingly collect their information." },
        { heading: "Changes & contact", body: "If this policy changes, we will update this page and the date above. For any privacy question, contact us through Profile > Store support in the app." },
      ]}
    />
  );
}
