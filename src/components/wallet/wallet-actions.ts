import { ArrowDownLeft, ArrowUpRight, Banknote, Plus, type LucideIcon } from "lucide-react";

export type WalletActionId = "deposit" | "send" | "receive" | "withdraw";

export type WalletAction = {
  id: WalletActionId;
  label: string;
  title: string;
  description: string;
  icon: LucideIcon;
  /** Empty, labelled slots that the real form fields will fill. */
  steps: { label: string; hint: string }[];
  cta: string;
};

export const WALLET_ACTIONS: WalletAction[] = [
  {
    id: "deposit",
    label: "Deposit",
    title: "Deposit funds",
    description: "Add money to your wallet from a bank account or card.",
    icon: Plus,
    steps: [
      { label: "Amount", hint: "How much you want to add, and in which currency." },
      { label: "Funding method", hint: "Bank transfer, debit card or mobile money." },
      { label: "Review", hint: "Fees, arrival time and confirmation." },
    ],
    cta: "Continue to deposit",
  },
  {
    id: "send",
    label: "Send Money",
    title: "Send money",
    description: "Transfer funds to another Eminent Wallet user or a bank account.",
    icon: ArrowUpRight,
    steps: [
      { label: "Recipient", hint: "Wallet ID, email, phone or bank details." },
      { label: "Amount", hint: "What they receive, including any exchange rate." },
      { label: "Security check", hint: "Confirm with your PIN or one-time code." },
    ],
    cta: "Review transfer",
  },
  {
    id: "receive",
    label: "Receive Money",
    title: "Receive money",
    description: "Share your wallet details so others can pay you.",
    icon: ArrowDownLeft,
    steps: [
      { label: "Your wallet details", hint: "Account number and wallet ID to share." },
      { label: "Payment request", hint: "Optional amount and note for the payer." },
      { label: "Share", hint: "QR code, link or copy to clipboard." },
    ],
    cta: "Create request",
  },
  {
    id: "withdraw",
    label: "Withdraw",
    title: "Withdraw funds",
    description: "Move money from your wallet to your bank account.",
    icon: Banknote,
    steps: [
      { label: "Amount", hint: "How much to withdraw from your available balance." },
      { label: "Destination", hint: "A saved or new bank account in your name." },
      { label: "Review", hint: "Fees, arrival time and final confirmation." },
    ],
    cta: "Review withdrawal",
  },
];
