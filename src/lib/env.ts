import { siteUrl } from "@/lib/config";

function need(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing environment variable ${name}. Copy .env.example to .env.local and fill it in.`);
  return value;
}

export const env = {
  supabaseUrl: () => need("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: () => need("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  serviceRoleKey: () => need("SUPABASE_SERVICE_ROLE_KEY", process.env.SUPABASE_SERVICE_ROLE_KEY),
  razorpayKeyId: () => need("NEXT_PUBLIC_RAZORPAY_KEY_ID", process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID),
  razorpaySecret: () => need("RAZORPAY_KEY_SECRET", process.env.RAZORPAY_KEY_SECRET),
  razorpayWebhookSecret: () => need("RAZORPAY_WEBHOOK_SECRET", process.env.RAZORPAY_WEBHOOK_SECRET),
  /** Real Razorpay keys are in place. Until then families can register, but not pay. */
  paymentsOpen: () => /^rzp_(test|live)_(?!x{6})[A-Za-z0-9]{10,}$/i.test(process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? "")
    && Boolean(process.env.RAZORPAY_KEY_SECRET) && !/^your-/.test(process.env.RAZORPAY_KEY_SECRET ?? ""),
  siteUrl: () => siteUrl,
  isConfigured: () => Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
};
