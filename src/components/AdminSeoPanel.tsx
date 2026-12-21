import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Globe,
  AlertCircle,
  CheckCircle2,
  FileText,
  Sparkles,
  MapPin,
  BarChart3,
  ExternalLink,
} from 'lucide-react';
import { Product, Category } from '../types';
import {
  generateDynamicLlmsTxt,
  generateDynamicSitemapXml,
  runCatalogSeoAudit,
} from '../utils/seo';
import { getConfiguredGaId, getConfiguredGscToken } from '../utils/analytics';

interface AdminSeoPanelProps {
  products: Product[];
  categories: Category[];
}

export const AdminSeoPanel: React.FC<AdminSeoPanelProps> = ({ products, categories }) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const audit = useMemo(() => runCatalogSeoAudit(products), [products]);
  const sitemapXml = useMemo(
    () => generateDynamicSitemapXml(products, categories),
    [products, categories]
  );
  const llmsTxt = useMemo(
    () => generateDynamicLlmsTxt(products, categories),
    [products, categories]
  );

  const gaId = getConfiguredGaId();
  const gscToken = getConfiguredGscToken();

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const handleDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const scoreColor =
    audit.overallScore >= 85
      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
      : audit.overallScore >= 60
      ? 'text-amber-800 bg-amber-50 border-amber-200'
      : 'text-rose-700 bg-rose-50 border-rose-200';

  return (
    <div className="p-6 max-h-[70vh] overflow-y-auto space-y-6 text-xs">
      {/* Header & Score Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-serif font-bold text-lg text-stone-900 flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#C59A3F]" />
            <span>SEO &amp; AI SEO Command Center</span>
          </h3>
          <p className="text-stone-500 mt-0.5">
            Live audit for every product, dynamic Schema.org status, sitemap.xml &amp; llms.txt exports.
          </p>
        </div>

        <div className={`px-4 py-2 rounded-xl border font-bold text-sm text-center ${scoreColor}`}>
          <div className="text-[10px] uppercase tracking-wider opacity-80">Catalog SEO Score</div>
          <div className="text-xl leading-tight">{audit.overallScore} / 100</div>
        </div>
      </div>

      {/* Quick Technical SEO Status Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3 rounded-xl bg-white border border-stone-200 space-y-1">
          <div className="flex items-center gap-1.5 text-emerald-700 font-bold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Schema.org</span>
          </div>
          <p className="text-[11px] text-stone-500">Product, Offer, Store, FAQ &amp; Breadcrumb active</p>
        </div>

        <div className="p-3 rounded-xl bg-white border border-stone-200 space-y-1">
          <div className="flex items-center gap-1.5 text-emerald-700 font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI SEO (GEO)</span>
          </div>
          <p className="text-[11px] text-stone-500">llms.txt, AI bots allowed &amp; Speakable active</p>
        </div>

        <div className="p-3 rounded-xl bg-white border border-stone-200 space-y-1">
          <div
            className={`flex items-center gap-1.5 font-bold ${
              gscToken ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {gscToken ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5" />
            )}
            <span>Search Console</span>
          </div>
          <p className="text-[11px] text-stone-500">
            {gscToken ? 'Verification token set' : 'Set VITE_GSC_VERIFICATION'}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-white border border-stone-200 space-y-1">
          <div
            className={`flex items-center gap-1.5 font-bold ${
              gaId ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {gaId ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5" />
            )}
            <span>GA4 Analytics</span>
          </div>
          <p className="text-[11px] text-stone-500">
            {gaId ? `Connected: ${gaId}` : 'Set VITE_GA4_MEASUREMENT_ID'}
          </p>
        </div>
      </div>

      {/* Dynamic Sitemap & llms.txt Exports (Includes ALL live Firebase products) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-[#FAF8F5] border border-stone-200 space-y-3">
          <div className="flex items-center gap-2 font-bold text-stone-900">
            <FileText className="w-4 h-4 text-[#C59A3F]" />
            <span>Dynamic XML Sitemap ({products.length} products)</span>
          </div>
          <p className="text-[11px] text-stone-600 leading-relaxed">
            Includes all live products, images, and categories. Update <code>public/sitemap.xml</code> whenever you publish new items.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                handleDownload('sitemap.xml', sitemapXml, 'application/xml;charset=utf-8')
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1A2332] hover:bg-black text-white rounded-lg font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#C59A3F]" />
              <span>Download sitemap.xml</span>
            </button>
            <button
              type="button"
              onClick={() => handleCopy('sitemap', sitemapXml)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-stone-300 text-stone-800 rounded-lg font-semibold cursor-pointer"
            >
              {copiedKey === 'sitemap' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedKey === 'sitemap' ? 'Copied!' : 'Copy XML'}</span>
            </button>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#FAF8F5] border border-stone-200 space-y-3">
          <div className="flex items-center gap-2 font-bold text-stone-900">
            <Sparkles className="w-4 h-4 text-[#C59A3F]" />
            <span>AI SEO Catalog (llms.txt)</span>
          </div>
          <p className="text-[11px] text-stone-600 leading-relaxed">
            Structured plain-text catalog for ChatGPT, Perplexity, Gemini &amp; Claude recommendations.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleDownload('llms.txt', llmsTxt, 'text/plain;charset=utf-8')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1A2332] hover:bg-black text-white rounded-lg font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#C59A3F]" />
              <span>Download llms.txt</span>
            </button>
            <button
              type="button"
              onClick={() => handleCopy('llms', llmsTxt)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-stone-300 text-stone-800 rounded-lg font-semibold cursor-pointer"
            >
              {copiedKey === 'llms' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedKey === 'llms' ? 'Copied!' : 'Copy llms.txt'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Live Per-Product SEO Audit Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="font-serif font-bold text-base text-stone-900 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#C59A3F]" />
            <span>
              Product SEO Audit ({audit.healthyProducts}/{audit.totalProducts} healthy)
            </span>
          </h4>
        </div>

        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
          {audit.items.map((item) => (
            <div
              key={item.productId}
              className="p-3 rounded-xl bg-white border border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="font-bold text-stone-900 truncate">{item.title}</div>
                <div className="text-[11px] text-stone-500">{item.category}</div>
                {item.issues.length > 0 ? (
                  <div className="text-[11px] text-amber-800 flex flex-wrap gap-1.5 pt-1">
                    {item.issues.map((issue, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 bg-amber-50 border border-amber-200 rounded-md"
                      >
                        • {issue}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="text-[11px] text-emerald-700 font-semibold pt-0.5">
                    All SEO checks passed (ready for Google &amp; AI Search)
                  </div>
                )}
              </div>

              <span
                className={`px-2.5 py-1 rounded-lg font-bold text-xs shrink-0 ${
                  item.score >= 85
                    ? 'bg-emerald-100 text-emerald-800'
                    : item.score >= 60
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {item.score}%
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Local SEO, GSC, GA4 & Off-Page / Backlink Action Plan */}
      <div className="p-4 rounded-xl bg-white border border-stone-200 space-y-3">
        <h4 className="font-serif font-bold text-base text-stone-900 flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#C59A3F]" />
          <span>External Setup Checklist (GSC, GA4, Local &amp; Off-Page SEO)</span>
        </h4>
        <ul className="space-y-2 text-[11px] text-stone-700 leading-relaxed list-disc pl-5">
          <li>
            <strong>Google Search Console (GSC):</strong> Verify your domain in GSC using{' '}
            <code>VITE_GSC_VERIFICATION</code> (or DNS TXT record), then submit{' '}
            <code>/sitemap.xml</code>.
          </li>
          <li>
            <strong>Google Analytics 4 (GA4):</strong> Add your real Measurement ID (
            <code>G-XXXXXXXXXX</code>) to <code>VITE_GA4_MEASUREMENT_ID</code> to activate automatic
            <code>page_view</code>, <code>view_item</code>, and <code>add_to_cart</code> tracking.
          </li>
          <li>
            <strong>Local SEO (Google Business Profile):</strong> Claim{' '}
            <strong>Riyadh Furniture Hub</strong> at <code>JP6G+793, Riyadh 12656</code> with exact
            same Name, Address &amp; Phone (+966 570 713 184), upload showroom photos, and collect
            Riyadh customer reviews.
          </li>
          <li>
            <strong>Off-Page SEO &amp; Backlinks:</strong> List the business consistently on Saudi
            directories (Haraj business profile, Maroof / Saudi Business Center, Yellow Pages SA,
            Google Maps, Instagram, TikTok, Pinterest) linking back to category &amp; product URLs.
          </li>
          <li>
            <strong>AI Search Visibility (Bing Webmaster):</strong> Import your GSC property into
            Bing Webmaster Tools so ChatGPT Search &amp; Copilot index your pages faster.
          </li>
        </ul>
        <div className="flex flex-wrap gap-3 pt-1 text-[11px] font-semibold">
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#A67D28] hover:underline"
          >
            <span>Open sitemap.xml</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <a
            href="/robots.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#A67D28] hover:underline"
          >
            <span>Open robots.txt</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <a
            href="/llms.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#A67D28] hover:underline"
          >
            <span>Open llms.txt</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </div>
  );
};
