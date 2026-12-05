import React, { useState } from 'react';
import { Globe, Key, Plus, Copy, Check, Trash2, Code2, Mail, AlertCircle } from 'lucide-react';
import { useSite } from '../context/SiteContext';
import { HybridCard } from '../components/MotionPrimitives';

export const SitesPage: React.FC = () => {
  const { userSites, sitesLoading, addSite, deleteSite } = useSite();
  const [name, setName] = useState('');
  const [domain, setDomain] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Enter a site name (at least 2 characters).');
      return;
    }
    setSubmitting(true);
    const { error: addErr } = await addSite(name, domain);
    setSubmitting(false);
    if (addErr) {
      setError(addErr);
      return;
    }
    setName('');
    setDomain('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold font-display tracking-tight">My Sites &amp; API Keys</h2>
        <p className="text-xs font-mono opacity-70 mt-1">
          Add your website URL to get a private API key for Contact Messages &amp; Analytics. Only you can access your data.
        </p>
      </div>

      {/* Add New Site Form */}
      <HybridCard className="p-5 sm:p-6">
        <h3 className="text-sm font-bold font-display mb-3 flex items-center gap-2">
          <Plus size={15} className="text-[#E06300]" />
          <span>Add Website</span>
        </h3>
        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-4">
            <label className="block text-[10px] font-mono font-bold uppercase tracking-wider mb-1">
              Site Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My Portfolio"
              className="hybrid-input px-3 py-2 text-xs sm:text-sm"
            />
          </div>
          <div className="sm:col-span-5">
            <label className="block text-[10px] font-mono font-bold uppercase tracking-wider mb-1">
              Domain / URL
            </label>
            <input
              type="text"
              required
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="https://example.dev"
              className="hybrid-input px-3 py-2 text-xs sm:text-sm"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#E06300] text-[#181818] text-xs sm:text-sm font-semibold neo-btn cursor-pointer disabled:opacity-50"
            >
              <Plus size={14} />
              <span>{submitting ? 'Adding...' : 'Add Site'}</span>
            </button>
          </div>
        </form>
        {error && (
          <p className="mt-2.5 text-xs text-red-600 dark:text-red-400 flex items-center gap-1.5">
            <AlertCircle size={13} />
            <span>{error}</span>
          </p>
        )}
      </HybridCard>

      {/* Registered Sites List */}
      {sitesLoading ? (
        <div className="hybrid-panel rounded-xl p-6 text-xs font-mono opacity-70">Loading your sites...</div>
      ) : userSites.length === 0 ? (
        <div className="hybrid-panel rounded-xl p-6 text-xs font-mono opacity-75">
          No custom sites added yet. Add your website above to generate your API key &amp; integration snippets.
        </div>
      ) : (
        <div className="space-y-4">
          {userSites.map((s) => {
            const contactSnippet = `fetch('https://metricsbox.vercel.app/api/contact', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-api-key': '${s.api_key}'
  },
  body: JSON.stringify({
    full_name: 'Visitor Name',
    email: 'visitor@example.com',
    subject: 'Hello',
    message: 'Message text'
  })
});`;

            const analyticsSnippet = `<script>
fetch('https://metricsbox.vercel.app/api/collect', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'x-api-key': '${s.api_key}' },
  body: JSON.stringify({ page_path: location.pathname, referrer: document.referrer })
});
</script>`;

            return (
              <HybridCard key={s.id} className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-[#E06300] text-[#181818] border-2 border-[#181818] flex items-center justify-center">
                      <Globe size={16} />
                    </div>
                    <div>
                      <h4 className="font-display font-bold text-base">{s.name}</h4>
                      <p className="text-xs font-mono opacity-75">{s.domain}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteSite(s.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EAE6DF] dark:bg-[#141414] text-red-600 dark:text-red-400 text-xs font-semibold neo-btn cursor-pointer"
                  >
                    <Trash2 size={13} />
                    <span>Remove</span>
                  </button>
                </div>

                {/* API Key */}
                <div className="p-3 rounded-lg hybrid-inset flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Key size={14} className="text-[#E06300] shrink-0" />
                    <span className="text-xs font-mono font-semibold truncate">{s.api_key}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopy(`key-${s.id}`, s.api_key)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#F2EFE9] dark:bg-[#1C1C1C] border border-[#181818] dark:border-white/40 text-[11px] font-mono font-semibold cursor-pointer"
                  >
                    {copiedId === `key-${s.id}` ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedId === `key-${s.id}` ? 'Copied' : 'Copy Key'}</span>
                  </button>
                </div>

                {/* Snippets */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-[#0d1117] text-slate-200 border-2 border-[#181818] space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="flex items-center gap-1.5 text-[#E06300] font-bold">
                        <Mail size={12} /> Contact Form API
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopy(`contact-${s.id}`, contactSnippet)}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-[#E06300] hover:text-[#181818] transition-colors cursor-pointer"
                      >
                        {copiedId === `contact-${s.id}` ? 'Copied!' : 'Copy'}
                      </button>
                    </div>
                    <pre className="text-[10px] overflow-x-auto leading-relaxed">{contactSnippet}</pre>
                    <p className="text-[10px] text-slate-400 font-mono leading-relaxed pt-1 border-t border-slate-800">
                      Paste in your form submit handler. Keep the keys (<code>full_name</code>, <code>email</code>, <code>subject</code>, <code>message</code>) exact and replace only the values with your form inputs.
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-[#0d1117] text-slate-200 border-2 border-[#181818] space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="flex items-center gap-1.5 text-[#E06300] font-bold">
                        <Code2 size={12} /> Analytics Script
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopy(`analytics-${s.id}`, analyticsSnippet)}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-[#E06300] hover:text-[#181818] transition-colors cursor-pointer"
                      >
                        {copiedId === `analytics-${s.id}` ? 'Copied!' : 'Copy'}
                      </button>
                    </div>
                    <pre className="text-[10px] overflow-x-auto leading-relaxed">{analyticsSnippet}</pre>
                    <p className="text-[10px] text-slate-400 font-mono leading-relaxed pt-1 border-t border-slate-800">
                      Paste as-is inside your site&apos;s <code>&lt;head&gt;</code> (<code>index.html</code> or Custom Code). No changes needed.
                    </p>
                  </div>
                </div>
              </HybridCard>
            );
          })}
        </div>
      )}
    </div>
  );
};
