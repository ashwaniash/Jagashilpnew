import { useStore } from '../context/StoreContext';
import { ProductImage } from './ProductImage';

export function CategoriesDirectoryView() {
  const {
    categories,
    giftRecipients,
    giftImages,
    occasions,
    feelings,
    siteImages,
    categorySections,
    openCategoryPage,
    openTagPage,
  } = useStore();

  if (categorySections.length > 0) {
    return (
      <main className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-6 space-y-6 bg-white">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A1A1A] tracking-tight">
          Shop by Category
        </h1>
        {categorySections.map((section) => (
          <section key={section.id} className="py-5 border-b border-[#EFEFEF] last:border-b-0">
            <h2 className="text-lg font-extrabold text-[#1A1A1A] mb-4">{section.name}</h2>
            <div className="flex flex-nowrap gap-3.5 sm:gap-4 overflow-x-auto no-scrollbar pb-1">
              {section.tiles.map((tile) => (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => {
                    if (tile.link_type === 'category') openCategoryPage(tile.link_value);
                    else openTagPage(tile.link_value);
                  }}
                  className="group w-[120px] sm:w-[150px] lg:w-[165px] shrink-0 text-center"
                >
                  <ProductImage
                    src={tile.image_url}
                    alt={tile.name}
                    type={tile.name}
                    className="aspect-square w-full rounded-2xl border border-[#F0F0F0] mb-2 group-hover:shadow-md transition-shadow"
                    imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <span className="text-xs sm:text-sm font-semibold text-[#1A1A1A] group-hover:text-[#E60023] transition-colors">
                    {tile.name}
                  </span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </main>
    );
  }

  return (
    <main className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-6 space-y-6 bg-white">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A1A1A] tracking-tight">
        Shop by Category
      </h1>

      <section className="py-5 border-b border-[#EFEFEF] last:border-b-0">
        <h2 className="text-lg font-extrabold text-[#1A1A1A] mb-4">Product Categories</h2>
        <div className="flex flex-nowrap gap-3.5 sm:gap-4 overflow-x-auto no-scrollbar pb-1">
          {categories.map((c) => (
            <button
              key={c.type}
              type="button"
              onClick={() => openCategoryPage(c.type)}
              className="group w-[140px] sm:w-[175px] lg:w-[195px] shrink-0 text-center border border-[#F0F0F0] rounded-2xl p-3 bg-white hover:shadow-lg hover:border-[#F0D5D8] transition-all"
            >
              <ProductImage
                src={c.icon_url || siteImages[`cat_icon_${c.type}`]}
                alt={c.label}
                type={c.type}
                className="aspect-square w-full rounded-xl mb-2.5"
                imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <span className="text-sm font-bold text-[#1A1A1A] group-hover:text-[#E60023] transition-colors">
                {c.label}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="py-5 border-b border-[#EFEFEF] last:border-b-0">
        <h2 className="text-lg font-extrabold text-[#1A1A1A] mb-4">Gifts for Everyone</h2>
        <div className="flex flex-nowrap gap-3.5 overflow-x-auto no-scrollbar pb-1">
          {giftRecipients.map((g) => (
            <button key={g.key} type="button" onClick={() => openTagPage(g.key)} className="group w-[112px] sm:w-[138px] shrink-0 text-center">
              <ProductImage
                src={g.image_url || giftImages[g.key]}
                alt={g.label}
                type="Gift"
                className="aspect-square w-full rounded-2xl border border-[#F0F0F0] mb-1.5 group-hover:shadow-md transition-shadow"
                compact
              />
              <span className="text-xs font-semibold text-[#1A1A1A] group-hover:text-[#E60023] transition-colors">
                {g.label}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="py-5 border-b border-[#EFEFEF] last:border-b-0">
        <h2 className="text-lg font-extrabold text-[#1A1A1A] mb-4">Gifts for Every Occasion</h2>
        <div className="flex flex-nowrap gap-3.5 overflow-x-auto no-scrollbar pb-1">
          {occasions.map((o) => (
            <button key={o.key} type="button" onClick={() => openTagPage(o.key)} className="group w-[112px] sm:w-[138px] shrink-0 text-center">
              <ProductImage
                src={o.image_url || siteImages[`occasion_${o.key}`]}
                alt={o.title}
                type="Gift"
                className="aspect-square w-full rounded-2xl border border-[#F0F0F0] mb-1.5 group-hover:shadow-md transition-shadow"
                compact
              />
              <span className="text-xs font-semibold text-[#1A1A1A] group-hover:text-[#E60023] transition-colors">
                {o.title}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="py-5 border-b border-[#EFEFEF] last:border-b-0">
        <h2 className="text-lg font-extrabold text-[#1A1A1A] mb-4">Gifts for Every Mood</h2>
        <div className="flex flex-nowrap gap-3.5 overflow-x-auto no-scrollbar pb-1">
          {feelings.map((f) => (
            <button key={f.key} type="button" onClick={() => openTagPage(f.key)} className="group w-[115px] sm:w-[145px] shrink-0 text-center">
              <ProductImage
                src={f.image_url || siteImages[`feeling_${f.key}`]}
                alt={f.label}
                type="Gift"
                className="aspect-square w-full rounded-2xl border border-[#F0F0F0] mb-1.5 group-hover:shadow-md transition-shadow"
                compact
              />
              <span className="text-xs font-semibold text-[#1A1A1A] group-hover:text-[#E60023] transition-colors">
                {f.label}
              </span>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
