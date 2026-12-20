"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AppIcon } from "./app-icon";
import styles from "./listing-wizard.module.css";

type Category = { id: string; name: string; slug: string; domain: string; children?: Category[] };
type Price = { median: number; low: number; high: number; count: number };
type Candidate = {
  categoryId: string; categoryName: string; categorySlug: string; matchCount: number;
  localHint?: { brand: string; model: string } | null; price: Price | null;
};
type Vision = {
  product: string; brand: string; model: string; color: string; details: string[]; evidence: string;
  category: { id: string; slug: string; name: string } | null;
};
type ProductFields = { product: string; brand: string; model: string; color: string; condition: string; details: string };
export type SmartListingSelection = {
  categoryId: string; title: string; description: string; photo: File; price: Price | null;
  attributes: Pick<ProductFields, "brand" | "model" | "color" | "condition">;
};

const emptyFields: ProductFields = { product: "", brand: "", model: "", color: "", condition: "", details: "" };
const photoTypes = "image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,.heic,.heif";
const api = () => (process.env.NEXT_PUBLIC_API_URL ?? "/api").replace(/\/$/, "");
const money = (value: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(value / 100);

async function prepare(file: File) {
  if (file.size > 30 * 1024 * 1024) throw Error("Choisissez une photo de 30 Mo maximum.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => { throw Error("Cette photo ne peut pas être ouverte. Essayez un fichier JPG ou PNG."); });
    if (image.naturalWidth < 32 || image.naturalHeight < 32) throw Error("La photo est trop petite pour être analysée.");
    const scale = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext("2d");
    if (!context) throw Error("Cette photo ne peut pas être lue.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(Error("Cette photo ne peut pas être lue.")), "image/jpeg", .9);
    });
  } finally { URL.revokeObjectURL(url); }
}

async function photoRequest<T>(path: string, photo: Blob, signal: AbortSignal, consent = false): Promise<T> {
  const response = await fetch(api() + path, {
    method: "POST",
    credentials: "include",
    headers: consent
      ? { "content-type": "image/jpeg", "x-photo-analysis-consent": "openai-v1" }
      : { "content-type": "image/jpeg" },
    body: photo,
    signal,
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (result.error === "vision_daily_limit") throw Error("La limite quotidienne de reconnaissance est atteinte.");
    if (response.status === 429) throw Error("Attendez quelques instants avant de relancer l’analyse.");
    throw Error(consent ? "La reconnaissance du produit est momentanément indisponible." : "Les annonces similaires sont momentanément indisponibles.");
  }
  return result as T;
}

export function SmartListingAssistant({ categories, onApply }: {
  categories: Category[];
  onApply: (selection: SmartListingSelection) => void;
}) {
  const [config, setConfig] = useState<{ smartListing: boolean; vision: boolean; description: boolean } | null>(null);
  const [allowVision, setAllowVision] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [analysisPhoto, setAnalysisPhoto] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [selected, setSelected] = useState("");
  const [vision, setVision] = useState<Vision | null>(null);
  const [fields, setFields] = useState<ProductFields>(emptyFields);
  const [titleEdit, setTitleEdit] = useState<string | null>(null);
  const [descriptionEdit, setDescriptionEdit] = useState<string | null>(null);
  const [busy, setBusy] = useState<"photo" | "description" | null>(null);
  const [notice, setNotice] = useState("");
  const [visionError, setVisionError] = useState("");
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const manualCategory = useRef(false);

  const leaves = useMemo(() => categories.flatMap(root => (root.children ?? []).flatMap(branch =>
    (branch.children?.length ? branch.children.map(item => ({ ...item, path: `${root.name} › ${branch.name} › ${item.name}` }))
      : [{ ...branch, path: `${root.name} › ${branch.name}` }]).filter(item => item.domain === "GENERAL")
  )), [categories]);
  const chosen = leaves.find(item => item.id === selected);
  const match = candidates.find(item => item.categoryId === selected);
  const proposedTitle = [...new Set([fields.product, fields.brand, fields.model].map(value => value.trim()).filter(Boolean))].join(" ").slice(0, 120);
  const title = titleEdit ?? proposedTitle;
  const facts = [
    { label: "Produit", value: fields.product.trim() },
    { label: "Marque", value: fields.brand.trim() },
    { label: "Modèle", value: fields.model.trim() },
    { label: "Couleur", value: fields.color.trim() },
    { label: "État déclaré par le vendeur", value: fields.condition },
    { label: "Détails vérifiés", value: fields.details.trim() },
  ].filter(fact => fact.value);
  const description = descriptionEdit ?? [
    title.trim() ? `${title.trim()}.` : "",
    ...facts.slice(1).map(fact => `${fact.label} : ${fact.value}`),
  ].filter(Boolean).join("\n");

  useEffect(() => {
    const controller = new AbortController();
    fetch(api() + "/public/ai-assistant", { cache: "no-store", signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(settings => { if (settings) setConfig(settings); }).catch(() => {});
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!analysisPhoto) { setPreviewUrl(""); return; }
    const url = URL.createObjectURL(analysisPhoto);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [analysisPhoto]);
  useEffect(() => () => request.current?.abort(), []);

  function updateField(key: keyof ProductFields, value: string) {
    setFields(previous => ({ ...previous, [key]: value }));
  }

  function chooseCategory(id: string) {
    manualCategory.current = Boolean(id);
    setSelected(id);
  }

  async function identify(blob: Blob, signal: AbortSignal) {
    try {
      const result = await photoRequest<{ suggestion: Vision }>("/listings/ai-product-vision", blob, signal, true);
      const suggestion = result.suggestion;
      if (!suggestion?.product) {
        setVisionError("Le produit n’a pas pu être identifié. Essayez une photo où il apparaît seul.");
        return;
      }
      setVision(suggestion);
      const matchingCategory = leaves.find(category => category.id === suggestion.category?.id);
      if (matchingCategory && !manualCategory.current) setSelected(matchingCategory.id);
      setFields(previous => ({
        ...previous,
        product: previous.product || suggestion.product,
        brand: previous.brand || suggestion.brand,
        model: previous.model || suggestion.model,
        color: previous.color || suggestion.color,
        details: previous.details || (suggestion.details ?? []).join("\n").slice(0, 500),
      }));
    } catch (error) {
      if (!signal.aborted) setVisionError(error instanceof Error ? error.message : "La reconnaissance est momentanément indisponible.");
    }
  }

  async function runPhotoTask(task: (signal: AbortSignal) => Promise<void>) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy("photo");
    setVisionError("");
    const timeout = window.setTimeout(() => controller.abort(), 28000);
    try { await task(controller.signal); }
    finally { window.clearTimeout(timeout); request.current = null; setBusy(null); }
  }

  async function analyze(input?: File) {
    if (!input || request.current) return;
    setNotice("");setVision(null);setFields(emptyFields);setCandidates([]);setSelected("");
    setTitleEdit(null);setDescriptionEdit(null);setPhoto(null);setAnalysisPhoto(null);
    manualCategory.current = false;
    await runPhotoTask(async signal => {
      try {
        const blob = await prepare(input);
        if (signal.aborted) return;
        setPhoto(input);
        setAnalysisPhoto(blob);
        const similarListings = photoRequest<{ candidates: Candidate[] }>("/listings/ai-photo-suggestions", blob, signal)
          .then(result => setCandidates(result.candidates.filter(candidate => leaves.some(item => item.id === candidate.categoryId))))
          .catch(() => {});
        await Promise.all([similarListings, allowVision ? identify(blob, signal) : Promise.resolve()]);
        if (signal.aborted) setNotice("L’analyse a pris trop de temps. Vous pouvez réessayer ou compléter les champs.");
      } catch (error) {
        if (!signal.aborted) setNotice(error instanceof Error ? error.message : "Cette photo ne peut pas être analysée.");
      }
    });
  }

  async function generateDescription() {
    if (!chosen || title.trim().length < 5 || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy("description");
    setNotice("");
    const timer = window.setTimeout(() => controller.abort(), 25000);
    try {
      const response = await fetch(api() + "/listings/ai-description", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ categoryId: chosen.id, title: title.trim(), attributes: facts }),
        signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok || typeof result.description !== "string") throw Error();
      setDescriptionEdit(result.description);
    } catch { setNotice("La rédaction IA est indisponible. Vous pouvez utiliser ou modifier le texte proposé."); }
    finally { window.clearTimeout(timer);request.current = null;setBusy(null); }
  }

  if (!config?.smartListing) return null;

  return (
    <section className={styles.smartAssistant} aria-label="Créer une annonce à partir d’une photo">
      <div className={styles.smartHead}>
        <span><AppIcon name="sparkles" /></span>
        <div><strong>Créer une annonce à partir d’une photo</strong><small>Vérifiez la catégorie et les informations proposées avant de continuer.</small></div>
      </div>
      {config.vision && (
        <label className={styles.smartConsent}>
          <input type="checkbox" checked={allowVision} disabled={Boolean(busy)} onChange={event => {
            const checked = event.target.checked;
            setAllowVision(checked);
            if (checked && analysisPhoto && !vision) void runPhotoTask(signal => identify(analysisPhoto, signal));
          }} />
          <span>
            Identifier le produit et sa catégorie avec OpenAI
            <small>J’autorise l’envoi de la photo réduite. Évitez les visages et les informations personnelles.</small>
          </span>
        </label>
      )}
      <input ref={gallery} type="file" accept={photoTypes} hidden onChange={event => { void analyze(event.target.files?.[0]); event.target.value = ""; }} />
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={event => { void analyze(event.target.files?.[0]); event.target.value = ""; }} />
      <div className={styles.smartActions}>
        <button type="button" disabled={Boolean(busy) || !leaves.length} onClick={() => gallery.current?.click()}><AppIcon name="image" /> {photo ? "Changer la photo" : "Choisir une photo"}</button>
        <button type="button" disabled={Boolean(busy) || !leaves.length} onClick={() => camera.current?.click()}><AppIcon name="camera" /> Prendre une photo</button>
      </div>
      {previewUrl && <img className={styles.smartPreview} src={previewUrl} alt="Photo choisie pour l’analyse" />}
      {busy && <p role="status">{busy === "photo" ? "Analyse de la photo en cours…" : "Préparation de la description…"}</p>}
      {notice && <p role="alert">{notice}</p>}
      {visionError && <p role="status">{visionError} {allowVision && analysisPhoto && !busy && <button className={styles.smartCandidate} type="button" onClick={() => void runPhotoTask(signal => identify(analysisPhoto, signal))}>Réessayer</button>}</p>}
      {photo && (
        <>
          {vision?.category && !manualCategory.current && <p role="status">Catégorie proposée : <strong>{vision.category.name}</strong></p>}
          {!vision?.category && candidates.length > 0 && (
            <>
              <strong>Catégories d’annonces similaires</strong>
              {candidates.map(candidate => (
                <button key={candidate.categoryId} type="button" className={styles.smartCandidate} disabled={Boolean(busy)}
                  aria-pressed={selected === candidate.categoryId} onClick={() => chooseCategory(candidate.categoryId)}>
                  <span>{candidate.categoryName}</span><small>{candidate.matchCount} annonce{candidate.matchCount>1?"s":""}</small>
                  <AppIcon name={selected === candidate.categoryId ? "circle-check" : "arrow-right"} />
                </button>
              ))}
            </>
          )}
          <label><span>Catégorie *</span>
            <select value={selected} disabled={Boolean(busy)} onChange={event => chooseCategory(event.target.value)}>
              <option value="">Choisir la catégorie</option>
              {leaves.map(category => <option key={category.id} value={category.id}>{category.path}</option>)}
            </select>
          </label>
          {match?.price && (
            <div className={styles.benchmarkResult}>
              <strong>Prix médian : {money(match.price.median)}</strong>
              <span>Fourchette centrale : {money(match.price.low)} – {money(match.price.high)}</span>
              <small>Prix affichés sur {match.price.count} annonces visuellement proches.</small>
            </div>
          )}
          {!vision && !fields.brand && match?.localHint && (
            <button type="button" disabled={Boolean(busy)} className={styles.smartCandidate} onClick={() => {
              updateField("brand", match.localHint!.brand);
              updateField("model", match.localHint!.model);
            }}>
              Vérifier et utiliser {match.localHint.brand} {match.localHint.model}
            </button>
          )}
          <div className={styles.smartDetails}>
            <label><span>Produit *</span><input value={fields.product} disabled={Boolean(busy)} maxLength={100} onChange={event => updateField("product", event.target.value)} /></label>
            <label><span>Couleur</span><input value={fields.color} disabled={Boolean(busy)} maxLength={60} onChange={event => updateField("color", event.target.value)} /></label>
            <label><span>Marque</span><input value={fields.brand} disabled={Boolean(busy)} maxLength={80} onChange={event => updateField("brand", event.target.value)} /></label>
            <label><span>Modèle</span><input value={fields.model} disabled={Boolean(busy)} maxLength={80} onChange={event => updateField("model", event.target.value)} /></label>
          </div>
          {vision?.evidence && <small>{vision.evidence}</small>}
          <label><span>État</span>
            <select value={fields.condition} disabled={Boolean(busy)} onChange={event => updateField("condition", event.target.value)}>
              <option value="">Non renseigné</option>
              {["Neuf", "Très bon état", "Bon état", "État satisfaisant", "À réparer"].map(condition => <option key={condition}>{condition}</option>)}
            </select>
          </label>
          <label><span>Détails à vérifier</span><textarea rows={2} maxLength={500} value={fields.details} disabled={Boolean(busy)}
            onChange={event => updateField("details", event.target.value)} placeholder="Coupe, motif, éléments visibles…" /></label>
          {chosen && fields.product.trim() && (
            <div className={styles.smartDraft}>
              <label><span>Titre proposé</span><input value={title} maxLength={120} disabled={Boolean(busy)} onChange={event => setTitleEdit(event.target.value)} /></label>
              <label><span>Description proposée</span><textarea rows={4} maxLength={11500} value={description} disabled={Boolean(busy)} onChange={event => setDescriptionEdit(event.target.value)} /></label>
              <div className={styles.smartActions}>
                <button type="button" className={styles.smartPrimary} disabled={Boolean(busy) || title.trim().length < 5 || !description.trim()} onClick={() => onApply({
                  categoryId: chosen.id, title: title.trim(), description: description.trim(), photo, price: match?.price ?? null,
                  attributes: { brand: fields.brand, model: fields.model, color: fields.color, condition: fields.condition },
                })}>Utiliser dans mon annonce</button>
                {config.description && <button type="button" disabled={Boolean(busy) || title.trim().length < 5} onClick={() => void generateDescription()}>Reformuler la description</button>}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
