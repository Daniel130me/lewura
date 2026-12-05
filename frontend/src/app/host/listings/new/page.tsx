"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowLeft, CheckCircle2, Upload } from "lucide-react";
import { apiFetch, jsonBody } from "@/lib/api/client";
import { AMENITIES, CITIES, PROPERTY_TYPES, UTILITY_BILL_TYPES } from "@/lib/constants";
import { useAuth } from "@/components/auth-provider";

interface UploadedFile {
  key: string;
  fileName: string;
}

interface PresignResponse {
  key: string;
  uploadUrl: string;
  maxBytes: number;
}

async function uploadToStorage(file: File, kind: "LISTING_PHOTO" | "UTILITY_BILL"): Promise<UploadedFile> {
  // Ask the existing backend for a short-lived Cloudflare R2 upload URL.
  const signed = await apiFetch<PresignResponse>(
    "/api/uploads/presign",
    jsonBody("POST", { kind, contentType: file.type }),
  );

  if (file.size > signed.maxBytes) {
    throw new Error(file.name + " is larger than the allowed file size.");
  }

  const response = await fetch(signed.uploadUrl, {
    method: "PUT",
    headers: { "content-type": file.type },
    body: file,
  });

  if (!response.ok) {
    throw new Error("We couldn't upload " + file.name + ". Please try again.");
  }

  return { key: signed.key, fileName: file.name };
}

export default function NewHostListingPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [city, setCity] = useState<(typeof CITIES)[number]>("Lekki");
  const [address, setAddress] = useState("");
  const [propertyType, setPropertyType] = useState<(typeof PROPERTY_TYPES)[number]>("Apartment");
  const [bedrooms, setBedrooms] = useState("2");
  const [beds, setBeds] = useState("2");
  const [bathrooms, setBathrooms] = useState("2");
  const [maxGuests, setMaxGuests] = useState("4");
  const [price, setPrice] = useState("");
  const [cautionFee, setCautionFee] = useState("0");
  const [amenities, setAmenities] = useState<string[]>(["Wi-Fi", "Air conditioning"]);
  const [petsAllowed, setPetsAllowed] = useState(false);
  const [smokingAllowed, setSmokingAllowed] = useState(false);
  const [partiesAllowed, setPartiesAllowed] = useState(false);
  const [kidsAllowed, setKidsAllowed] = useState(true);
  const [billType, setBillType] = useState<(typeof UTILITY_BILL_TYPES)[number]>("NEPA/EKEDC Bill");
  const [photos, setPhotos] = useState<File[]>([]);
  const [billFile, setBillFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [progress, setProgress] = useState("");

  function toggleAmenity(value: string) {
    setAmenities((current) => current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value]);
  }

  function handlePhotos(event: React.ChangeEvent<HTMLInputElement>) {
    setPhotos(Array.from(event.target.files || []).slice(0, 30));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (description.trim().length < 40) {
      setError("Please write at least 40 characters about your property.");
      return;
    }
    if (photos.length < 5) {
      setError("Add at least five property photos before submitting for verification.");
      return;
    }
    if (!billFile) {
      setError("Upload a utility bill as proof of ownership or authority to list.");
      return;
    }

    setIsSaving(true);
    try {
      const uploadedPhotos: UploadedFile[] = [];
      for (let index = 0; index < photos.length; index += 1) {
        setProgress("Uploading photo " + (index + 1) + " of " + photos.length + "...");
        uploadedPhotos.push(await uploadToStorage(photos[index], "LISTING_PHOTO"));
      }

      setProgress("Uploading your utility bill...");
      const utilityBill = await uploadToStorage(billFile, "UTILITY_BILL");

      setProgress("Saving your property details...");
      const payload = {
        title: title.trim(),
        description: description.trim(),
        city,
        address: address.trim(),
        propertyType,
        bedrooms: Number(bedrooms),
        beds: Number(beds),
        bathrooms: Number(bathrooms),
        maxGuests: Number(maxGuests),
        bedroomLock: false,
        amenities,
        petsAllowed,
        smokingAllowed,
        partiesAllowed,
        kidsAllowed,
        quietFrom: null,
        quietTo: null,
        additionalRules: null,
        safetyCamera: false,
        safetyWeapons: false,
        safetyNoise: false,
        photos: uploadedPhotos.map((photo) => ({ key: photo.key })),
        pricePerNight: Number(price),
        cautionFee: Number(cautionFee),
        weekendPrice: null,
        weekendPct: null,
        discount: "NONE",
        utilityBill: { type: billType, key: utilityBill.key, fileName: utilityBill.fileName },
      };

      const created = await apiFetch<{ listing: { id: string } }>("/api/host/listings", jsonBody("POST", payload));

      setProgress("Submitting your property for verification...");
      await apiFetch("/api/host/listings/" + created.listing.id + "/submit", { method: "POST" });

      router.replace("/host");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn't save your property.");
    } finally {
      setIsSaving(false);
      setProgress("");
    }
  }

  if (isLoading) return <div className="container page-section"><div className="skeleton skeleton--card" /></div>;
  if (!user) return <div className="container page-section"><p>Please log in to list a property.</p><Link className="btn" href="/login?next=/host/listings/new">Log in</Link></div>;

  return (
    <div className="container dashboard-shell">
      <div className="page-heading">
        <Link className="text-link" href="/host"><ArrowLeft size={14} /> Host workspace</Link>
        <span className="eyebrow" style={{ display: "block", marginTop: 18 }}>New property</span>
        <h1>Tell us about your place</h1>
        <p>Complete the details below. Your property and verification documents are uploaded to the existing Lewura storage service.</p>
      </div>

      <form className="listing-form" onSubmit={handleSubmit}>
        {error ? <div className="form-error" role="alert">{error}</div> : null}
        <section className="panel form-stack">
          <h2>Basic information</h2>
          <div className="form-field"><label htmlFor="listing-title">Property title (up to 30 characters)</label><input id="listing-title" maxLength={30} required value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Modern Lekki apartment" /></div>
          <div className="form-field"><label htmlFor="listing-description">Description (at least 40 characters)</label><textarea id="listing-description" minLength={40} maxLength={500} required value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the property, its best features and what guests can expect." /><span className="form-hint">{description.length}/500 characters</span></div>
          <div className="form-grid">
            <div className="form-field"><label htmlFor="listing-city">Area</label><select id="listing-city" value={city} onChange={(event) => setCity(event.target.value as (typeof CITIES)[number])}>{CITIES.map((item) => <option key={item}>{item}</option>)}</select></div>
            <div className="form-field"><label htmlFor="listing-type">Property type</label><select id="listing-type" value={propertyType} onChange={(event) => setPropertyType(event.target.value as (typeof PROPERTY_TYPES)[number])}>{PROPERTY_TYPES.map((item) => <option key={item}>{item}</option>)}</select></div>
          </div>
          <div className="form-field"><label htmlFor="listing-address">Street address</label><input id="listing-address" required value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Full address (not shown publicly)" /></div>
        </section>

        <section className="panel form-stack">
          <h2>Property details</h2>
          <div className="form-grid form-grid--four">
            <div className="form-field"><label htmlFor="bedrooms">Bedrooms</label><input id="bedrooms" type="number" min="1" max="10" value={bedrooms} onChange={(event) => setBedrooms(event.target.value)} /></div>
            <div className="form-field"><label htmlFor="beds">Beds</label><input id="beds" type="number" min="1" max="20" value={beds} onChange={(event) => setBeds(event.target.value)} /></div>
            <div className="form-field"><label htmlFor="bathrooms">Bathrooms</label><input id="bathrooms" type="number" min="1" max="10" value={bathrooms} onChange={(event) => setBathrooms(event.target.value)} /></div>
            <div className="form-field"><label htmlFor="guests">Max guests</label><input id="guests" type="number" min="1" max="20" value={maxGuests} onChange={(event) => setMaxGuests(event.target.value)} /></div>
          </div>
          <h3 className="form-subtitle">Amenities</h3>
          <div className="checkbox-grid">
            {AMENITIES.map((item) => <label className="checkbox-option" key={item}><input type="checkbox" checked={amenities.includes(item)} onChange={() => toggleAmenity(item)} /> {item}</label>)}
          </div>
          <h3 className="form-subtitle">House rules</h3>
          <div className="checkbox-grid">
            <label className="checkbox-option"><input type="checkbox" checked={petsAllowed} onChange={(event) => setPetsAllowed(event.target.checked)} /> Pets allowed</label>
            <label className="checkbox-option"><input type="checkbox" checked={smokingAllowed} onChange={(event) => setSmokingAllowed(event.target.checked)} /> Smoking allowed</label>
            <label className="checkbox-option"><input type="checkbox" checked={partiesAllowed} onChange={(event) => setPartiesAllowed(event.target.checked)} /> Parties allowed</label>
            <label className="checkbox-option"><input type="checkbox" checked={kidsAllowed} onChange={(event) => setKidsAllowed(event.target.checked)} /> Children welcome</label>
          </div>
        </section>

        <section className="panel form-stack">
          <h2>Pricing</h2>
          <div className="form-grid">
            <div className="form-field"><label htmlFor="nightly-price">Price per night (₦)</label><input id="nightly-price" type="number" min="1" required value={price} onChange={(event) => setPrice(event.target.value)} placeholder="85000" /></div>
            <div className="form-field"><label htmlFor="caution-fee">Caution fee (₦)</label><input id="caution-fee" type="number" min="0" value={cautionFee} onChange={(event) => setCautionFee(event.target.value)} /></div>
          </div>
        </section>

        <section className="panel form-stack">
          <h2>Photos and verification</h2>
          <div className="upload-box">
            <label htmlFor="listing-photos"><strong><Upload size={16} /> Property photos</strong></label>
            <p className="form-hint">Choose at least five clear photos. Up to 30 images are supported.</p>
            <input id="listing-photos" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={handlePhotos} />
            <span className="form-hint">{photos.length} photo(s) selected</span>
          </div>
          <div className="form-grid">
            <div className="form-field"><label htmlFor="bill-type">Utility bill type</label><select id="bill-type" value={billType} onChange={(event) => setBillType(event.target.value as (typeof UTILITY_BILL_TYPES)[number])}>{UTILITY_BILL_TYPES.map((item) => <option key={item}>{item}</option>)}</select></div>
            <div className="form-field"><label htmlFor="utility-bill">Upload utility bill</label><input id="utility-bill" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(event) => setBillFile(event.target.files?.[0] || null)} /></div>
          </div>
          <p className="form-hint"><CheckCircle2 size={14} /> Your uploaded files are stored in Cloudflare R2. The street address and utility bill are not shown on public listing pages.</p>
        </section>

        {progress ? <div className="form-success" role="status">{progress}</div> : null}
        <div className="spread listing-submit-row">
          <Link className="btn btn--outline" href="/host">Cancel</Link>
          <button className="btn" type="submit" disabled={isSaving}>{isSaving ? "Please wait..." : "Save and submit for review"}</button>
        </div>
      </form>
    </div>
  );
}
