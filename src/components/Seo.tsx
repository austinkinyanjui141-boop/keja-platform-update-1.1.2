import { useEffect } from "react";

const defaultTitle = "Keja | Verified Rentals & Short Stays in Kenya";
const defaultDescription = "Find verified rentals, apartments, bedsitters and short stays across Kenya.";
const publicOrigin = "https://keja.streamhubs.xyz";

function setMeta(selector: string, attribute: "name" | "property", key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(selector);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.content = content;
}

export function Seo({
  title = defaultTitle,
  description = defaultDescription,
  path = "/",
  image,
  type = "website",
}: {
  title?: string;
  description?: string;
  path?: string;
  image?: string | null;
  type?: "website" | "article";
}) {
  useEffect(() => {
    const canonicalUrl = new URL(path, publicOrigin).toString();
    const imageUrl = image ? new URL(image, publicOrigin).toString() : null;
    document.title = title;
    setMeta('meta[name="description"]', "name", "description", description);
    setMeta('meta[property="og:title"]', "property", "og:title", title);
    setMeta('meta[property="og:description"]', "property", "og:description", description);
    setMeta('meta[property="og:url"]', "property", "og:url", canonicalUrl);
    setMeta('meta[property="og:type"]', "property", "og:type", type);
    setMeta('meta[name="twitter:title"]', "name", "twitter:title", title);
    setMeta('meta[name="twitter:description"]', "name", "twitter:description", description);
    if (imageUrl) {
      setMeta('meta[property="og:image"]', "property", "og:image", imageUrl);
      setMeta('meta[name="twitter:image"]', "name", "twitter:image", imageUrl);
      setMeta('meta[name="twitter:card"]', "name", "twitter:card", "summary_large_image");
    }
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
  }, [description, image, path, title, type]);
  return null;
}
