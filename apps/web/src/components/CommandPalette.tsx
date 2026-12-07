import { useEffect, useRef, useState } from 'preact/hooks';

interface CommandItem {
  label: string;
  category: string;
  href: string;
}

const ITEMS: CommandItem[] = [
  { label: 'Listing Studio, Photo-to-listing (9 channels)', category: 'Studio', href: '/studio' },
  { label: 'Cross-List CSV Converter, 500-SKU migrator', category: 'Workflow', href: '/cross-list' },
  { label: 'Listing Doctor, Audit & heal live URLs', category: 'Workflow', href: '/doctor' },
  { label: 'Universal Auto-Fill Chrome and Edge Extension (8 KB)', category: 'Extension', href: '/autofill' },
  { label: 'Pricing, Free, Starter, Pro (₹299 / $9), Growth, Agency & Credit Packs', category: 'Plans', href: '/pricing' },
  { label: 'Account & Credits, Sign in, manage plan & billing history', category: 'Account', href: '/account' },
  { label: 'Tools hub, All 12 free seller tools & 4 workspaces', category: 'Hub', href: '/tools/' },
  { label: 'Global profit, fee, and GST/VAT calculator (9 portals)', category: 'Tool', href: '/tools/profit-calculator' },
  { label: 'Image compliance checker & 1600px white resizer', category: 'Tool', href: '/tools/image-checker' },
  { label: 'HSN code finder & GST / VAT calculator', category: 'Tool', href: '/tools/hsn-gst-calculator' },
  { label: 'EAN-13 product barcode & SKU label generator', category: 'Tool', href: '/tools/barcode-generator' },
  { label: 'Volumetric & billable shipping weight calculator', category: 'Tool', href: '/tools/volumetric-weight' },
  { label: 'Title generator and limit checker', category: 'Tool', href: '/tools/title-generator' },
  { label: 'Description and bullets generator', category: 'Tool', href: '/tools/description-generator' },
  { label: 'Tags and keywords generator (Etsy 13 + Amazon bytes)', category: 'Tool', href: '/tools/tags-generator' },
  { label: 'SKU generator with duplicate check', category: 'Tool', href: '/tools/sku-generator' },
  { label: 'Listing score linter (0–100)', category: 'Tool', href: '/tools/listing-score' },
  { label: 'Competitor compare (head-to-head 2 live URLs)', category: 'Tool', href: '/tools/competitor-compare' },
  { label: 'Character and UTF-8 byte counter', category: 'Tool', href: '/tools/character-counter' },
  { label: 'All 9 marketplace rule guides', category: 'Marketplace', href: '/marketplaces/' },
  { label: 'Amazon listing rules and byte limits', category: 'Marketplace', href: '/marketplaces/amazon' },
  { label: 'Etsy listing rules and 13-tag guide', category: 'Marketplace', href: '/marketplaces/etsy' },
  { label: 'eBay 80-character title rules', category: 'Marketplace', href: '/marketplaces/ebay' },
  { label: 'Shopify SEO limits', category: 'Marketplace', href: '/marketplaces/shopify' },
  { label: 'Walmart listing rules', category: 'Marketplace', href: '/marketplaces/walmart' },
  { label: 'Flipkart India listing rules', category: 'Marketplace', href: '/marketplaces/flipkart' },
  { label: 'Meesho India listing rules', category: 'Marketplace', href: '/marketplaces/meesho' },
  { label: 'Shopee and Lazada listing rules', category: 'Marketplace', href: '/marketplaces/shopee' },
  { label: 'Custom store & WooCommerce rules', category: 'Marketplace', href: '/marketplaces/custom' },
  { label: 'Seller guides and playbooks', category: 'Guides', href: '/guides/' },
  { label: 'Who ListLift is for (solo sellers, D2C, agencies)', category: 'Info', href: '/solutions' },
  { label: 'Why ListLift vs generic AI writers', category: 'Info', href: '/compare' },
  { label: 'Billing support & plan activation', category: 'Support', href: '/contact' },
  { label: 'Refund & cancellation policy', category: 'Support', href: '/refunds' },
];

export default function CommandPalette() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const filtered = ITEMS.filter((item) =>
    `${item.label} ${item.category}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const openDialog = () => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) {
      setQuery('');
      setActiveIndex(0);
      dialog.showModal();
      inputRef.current?.focus();
    }
  };

  const closeDialog = () => {
    const dialog = dialogRef.current;
    if (dialog?.open) dialog.close();
  };

  useEffect(() => {
    const dialog = dialogRef.current;

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (dialogRef.current?.open) {
          closeDialog();
        } else {
          openDialog();
        }
      }
    };

    const onTriggerClick = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-open-cmd]')) {
        openDialog();
      }
    };

    const onBackdropClick = (e: MouseEvent) => {
      if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
      if (e.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= e.clientY &&
        e.clientY <= rect.top + rect.height &&
        rect.left <= e.clientX &&
        e.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('click', onTriggerClick);
    dialog?.addEventListener('click', onBackdropClick);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('click', onTriggerClick);
      dialog?.removeEventListener('click', onBackdropClick);
    };
  }, []);

  const onInputKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filtered.length === 0) return;
      setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filtered.length === 0) return;
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      const targetAnchor = listRef.current?.querySelectorAll<HTMLAnchorElement>('a')[activeIndex];
      if (targetAnchor) {
        targetAnchor.click();
      } else {
        window.location.href = filtered[activeIndex].href;
        closeDialog();
      }
    }
  };

  useEffect(() => {
    const activeEl = listRef.current?.children[activeIndex] as HTMLElement | undefined;
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, query]);

  return (
    <dialog
      ref={dialogRef}
      class="ll-dialog"
      aria-label="Search tools and marketplaces"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div style={{ padding: '12px', borderBottom: '1px solid var(--border)', display: 'flex', gap: '8px', alignItems: 'center' }}>
        <input
          ref={inputRef}
          type="search"
          class="input"
          role="combobox"
          aria-expanded="true"
          aria-controls="cmd-listbox"
          aria-activedescendant={filtered[activeIndex] ? `cmd-opt-${activeIndex}` : undefined}
          value={query}
          onInput={(e) => {
            setQuery((e.target as HTMLInputElement).value);
            setActiveIndex(0);
          }}
          onKeyDown={onInputKeyDown}
          placeholder="Search tools, marketplaces, or guides…"
          aria-label="Search tools and marketplaces"
        />
        <button type="button" class="btn btn-ghost btn-sm" onClick={closeDialog} aria-label="Close search">
          Esc
        </button>
      </div>

      <ul
        id="cmd-listbox"
        ref={listRef}
        role="listbox"
        data-lenis-prevent
        style={{
          listStyle: 'none',
          margin: 0,
          padding: '8px',
          maxHeight: '340px',
          overflowY: 'auto',
          overscrollBehavior: 'contain',
        }}
      >
        {filtered.length === 0 ? (
          <li class="muted" style={{ padding: '20px', textAlign: 'center', fontSize: '14px' }}>
            No matching tools found
          </li>
        ) : (
          filtered.map((item, idx) => (
            <li
              key={item.href}
              id={`cmd-opt-${idx}`}
              role="option"
              aria-selected={idx === activeIndex}
            >
              <a
                href={item.href}
                onClick={closeDialog}
                onMouseEnter={() => setActiveIndex(idx)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  color: 'var(--text)',
                  background: idx === activeIndex ? 'var(--subtle)' : 'transparent',
                  textDecoration: 'none',
                }}
              >
                <span style={{ fontSize: '14px', fontWeight: idx === activeIndex ? 500 : 400 }}>{item.label}</span>
                <span class="mono meta">{item.category}</span>
              </a>
            </li>
          ))
        )}
      </ul>
    </dialog>
  );
}
