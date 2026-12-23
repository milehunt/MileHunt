import { useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { api, resolveApiUrl } from '../../lib/api';

export function CompanyLogoPicker({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const chooseFile = async (file?: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Choose a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Company logo must be 2 MB or smaller.');
      return;
    }
    setError('');
    setUploading(true);
    try {
      const body = new FormData();
      body.append('logo', file);
      const result = await api.post<{ url: string }>('/api/jobs/company-logo', body);
      onChange(result.url);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Could not upload the logo.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div>
      <span className="mb-1 block text-xs font-semibold text-[#0E2239]">Company logo (optional)</span>
      <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
        {value ? <img src={resolveApiUrl(value)} alt="Company logo preview" className="h-12 w-12 rounded-lg border border-[#E2E8F0] bg-white object-contain" onError={(event) => { event.currentTarget.style.display = 'none'; }} /> : <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-white text-slate-400"><ImagePlus className="h-5 w-5" /></span>}
        <div className="min-w-0 flex-1"><p className="text-xs text-slate-500">JPG, PNG, or WebP · up to 2 MB</p><div className="mt-1.5 flex flex-wrap gap-2"><button type="button" disabled={uploading} onClick={() => inputRef.current?.click()} className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold text-[#0E2239] hover:border-[#F25C19] disabled:opacity-60">{uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5 text-[#F25C19]" />}{uploading ? 'Uploading…' : value ? 'Change image' : 'Add image'}</button>{value && <button type="button" disabled={uploading} onClick={() => onChange('')} className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs font-semibold text-slate-500 hover:bg-white"><X className="h-3.5 w-3.5" />Remove</button>}</div></div>
      </div>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => void chooseFile(event.target.files?.[0])} />
      {error && <p role="alert" className="mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  );
}
