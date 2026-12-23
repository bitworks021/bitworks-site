import type { Metadata } from "next";
import { Mail, MapPin, Phone } from "lucide-react";
import { ContactForm } from "@/components/contact-form";
import { preview, site } from "@/lib/config";

export const metadata: Metadata = { title: "Contact us", description: "Ask BITworks about AI and robotics classes for your child, or about bringing them to your school." };

const mapLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Vishishta Innovators, 4/4, Arundelpet, ${site.address.city}, ${site.address.state} ${site.address.pin}`)}`;

export default function ContactPage() {
  return (
    <div className="mx-auto grid max-w-7xl gap-x-16 gap-y-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.5fr]">
      <div>
        <h1 className="text-[42px] font-extrabold leading-none sm:text-6xl">Contact us</h1>
        <p className="mt-5 max-w-md text-xl">Ask about a class, a robotics course or bringing BITworks to your school.</p>
        <ul className="mt-8 grid gap-4 text-lg">
          <li className="flex items-center gap-3"><Mail aria-hidden className="size-5 shrink-0 text-brand" /><a className="break-all font-semibold hover:text-brand" href={`mailto:${site.supportEmail}`}>{site.supportEmail}</a></li>
          <li className="flex items-center gap-3"><Phone aria-hidden className="size-5 shrink-0 text-brand" /><a className="font-semibold hover:text-brand" href={`tel:${site.supportPhone.replace(/\s/g, "")}`}>{site.supportPhone}</a></li>
          <li className="flex items-start gap-3"><MapPin aria-hidden className="mt-1 size-5 shrink-0 text-brand" />
            <div>
              <address className="max-w-xs not-italic">{site.address.street}, {site.address.city}, {site.address.state} {site.address.pin}</address>
              <a className="mt-1 inline-block font-semibold text-brand underline underline-offset-4" href={mapLink} target="_blank" rel="noopener noreferrer">Open in Google Maps</a>
            </div>
          </li>
        </ul>
        {!preview && <p className="mt-8 text-sm text-ink-3">Grievance officer (DPDP Act): {site.supportEmail}</p>}
      </div>
      <ContactForm />
    </div>
  );
}
