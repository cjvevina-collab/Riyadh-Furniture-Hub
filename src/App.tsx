/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { User } from 'firebase/auth';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { FullHeroSlider } from './components/FullHeroSlider';
import { HomeCategoriesBar } from './components/HomeCategoriesBar';
import { 
  HomeFurnitureBanner, 
  OfficeFurnitureBanner 
} from './components/HeroBanners';
import { FeaturedProductsSection } from './components/FeaturedProductsSection';
import { AboutSection } from './components/AboutSection';
import { WhyChooseUsSection } from './components/WhyChooseUsSection';
import { BedroomCollectionSection } from './components/BedroomCollectionSection';
import { FAQSection } from './components/FAQSection';
import { CustomerSupportSection } from './components/CustomerSupportSection';
import { DeliveryBannerSection } from './components/DeliveryBannerSection';
import { ShopView } from './components/ShopView';
import { CategoriesView } from './components/CategoriesView';
import { ContactView } from './components/ContactView';
import { OurStoryView } from './components/OurStoryView';
import { ProductDetailView } from './components/ProductDetailView';
import { TestimonialsSection } from './components/TestimonialsSection';
import { CartDrawer } from './components/CartDrawer';
import { AdminPortal } from './components/AdminPortal';
import { Product, CartItem, Category } from './types';
import { fetchProducts, fetchCategories, listenToAuth } from './firebase';
import { INITIAL_PRODUCTS } from './data/initialData';
import { getStoredCategories } from './data/categories';
import { Language } from './data/translations';
import { applyRouteSeo } from './utils/seo';
import { initAnalyticsAndVerification, trackEvent, trackPageView } from './utils/analytics';

type AppTab = 'home' | 'story' | 'shop' | 'categories' | 'contact' | 'product';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function getProductHash(product: Product, allProducts: Product[]): string {
  const baseSlug = slugify(product.title);
  if (!baseSlug) {
    return `#product/${encodeURIComponent(product.id)}`;
  }
  const hasDuplicateTitle = allProducts.some(
    (p) => p.id !== product.id && slugify(p.title) === baseSlug
  );
  return hasDuplicateTitle
    ? `#product/${baseSlug}--${encodeURIComponent(product.id)}`
    : `#product/${baseSlug}`;
}

function getRouteHash(
  tab: AppTab,
  options?: { category?: string; product?: Product; products?: Product[] }
): string {
  switch (tab) {
    case 'home':
      return '#home';
    case 'story':
      return '#our-story';
    case 'categories':
      return '#categories';
    case 'contact':
      return '#contact';
    case 'shop': {
      const cat = options?.category;
      if (cat && cat !== 'all' && cat !== 'All Products') {
        const catSlug = slugify(cat) || encodeURIComponent(cat);
        return `#shop/${catSlug}`;
      }
      return '#shop';
    }
    case 'product': {
      if (options?.product) {
        return getProductHash(options.product, options.products || []);
      }
      return '#shop';
    }
    default:
      return '#home';
  }
}

function parseHashRoute(
  rawHash: string,
  productList: Product[],
  categoryList: Category[]
): { tab: AppTab; category: string; product: Product | null; isPendingProductSlug?: boolean } {
  const cleaned = rawHash.replace(/^#\/?/, '').trim();
  if (!cleaned || cleaned.toLowerCase() === 'home') {
    return { tab: 'home', category: 'all', product: null };
  }

  const slashIdx = cleaned.indexOf('/');
  const segment = (slashIdx === -1 ? cleaned : cleaned.slice(0, slashIdx)).toLowerCase();
  const rest = slashIdx === -1 ? '' : cleaned.slice(slashIdx + 1).trim();

  if (segment === 'our-story' || segment === 'story') {
    return { tab: 'story', category: 'all', product: null };
  }
  if (segment === 'categories') {
    return { tab: 'categories', category: 'all', product: null };
  }
  if (segment === 'contact' || segment === 'contacts') {
    return { tab: 'contact', category: 'all', product: null };
  }
  if (segment === 'shop') {
    if (!rest || rest.toLowerCase() === 'all' || rest.toLowerCase() === 'all-products') {
      return { tab: 'shop', category: 'all', product: null };
    }
    const decodedRest = decodeURIComponent(rest);
    const restSlug = slugify(decodedRest);
    const matchedCat = categoryList.find(
      (c) =>
        slugify(c.name) === restSlug ||
        slugify(c.id) === restSlug ||
        c.name.toLowerCase() === decodedRest.toLowerCase()
    );
    return {
      tab: 'shop',
      category: matchedCat ? matchedCat.name : decodedRest,
      product: null,
    };
  }
  if (segment === 'product' && rest) {
    const decodedRest = decodeURIComponent(rest);
    const idSeparatorIdx = decodedRest.lastIndexOf('--');
    const explicitId = idSeparatorIdx !== -1 ? decodedRest.slice(idSeparatorIdx + 2) : '';

    const matchedProduct =
      productList.find((p) => p.id === decodedRest) ||
      (explicitId ? productList.find((p) => p.id === explicitId) : undefined) ||
      productList.find((p) => slugify(p.title) === slugify(decodedRest)) ||
      productList.find((p) => p.title.toLowerCase() === decodedRest.toLowerCase()) ||
      null;

    if (matchedProduct) {
      return { tab: 'product', category: 'all', product: matchedProduct };
    }
    return { tab: 'product', category: 'all', product: null, isPendingProductSlug: true };
  }

  return { tab: 'home', category: 'all', product: null };
}

export default function App() {
  const [language, setLanguage] = useState<Language>('en');
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [productsLoaded, setProductsLoaded] = useState(false);
  const [categories, setCategories] = useState<Category[]>(() => getStoredCategories());
  
  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('rfh_cart_items');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  const productsRef = useRef<Product[]>(products);
  const categoriesRef = useRef<Category[]>(categories);
  const lastProgrammaticHashRef = useRef<string | null>(null);
  const justSelectedCategoryRef = useRef(false);

  productsRef.current = products;
  categoriesRef.current = categories;

  // Load products & categories from Firebase Firestore
  const loadProductData = async () => {
    try {
      const list = await fetchProducts();
      setProducts(list);
    } finally {
      setProductsLoaded(true);
    }
  };

  const loadCategoriesData = async () => {
    const list = await fetchCategories();
    if (list && list.length > 0) {
      setCategories(list);
    }
  };

  const navigateTo = useCallback(
    (
      tab: AppTab,
      options?: {
        category?: string;
        product?: Product;
        replace?: boolean;
        skipScroll?: boolean;
      }
    ) => {
      const nextCategory = options?.category !== undefined ? options.category : 'all';
      const targetHash = getRouteHash(tab, {
        category: nextCategory,
        product: options?.product,
        products: productsRef.current,
      });

      setActiveTab(tab);
      if (tab === 'shop') {
        setSelectedCategory(nextCategory);
        setSelectedProduct(null);
      } else if (tab === 'product' && options?.product) {
        setSelectedProduct(options.product);
      } else {
        setSelectedProduct(null);
      }

      if (window.location.hash !== targetHash) {
        if (options?.replace) {
          window.history.replaceState(null, '', targetHash);
        } else {
          lastProgrammaticHashRef.current = targetHash;
          window.location.hash = targetHash;
          window.setTimeout(() => {
            if (lastProgrammaticHashRef.current === targetHash) {
              lastProgrammaticHashRef.current = null;
            }
          }, 150);
        }
      }

      if (!options?.skipScroll) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    []
  );

  // Sync React state from URL hash (supports initial deep links + mobile/browser Back & Forward)
  const syncFromHash = useCallback(
    (scrollOnNavigate: boolean, isInitialMount = false) => {
      const currentHash = window.location.hash;

      if (isInitialMount && (!currentHash || currentHash === '#')) {
        window.history.replaceState(null, '', '#home');
        setActiveTab('home');
        setSelectedCategory('all');
        setSelectedProduct(null);
        return;
      }

      const parsed = parseHashRoute(currentHash, productsRef.current, categoriesRef.current);

      if (parsed.isPendingProductSlug) {
        // Wait for Firestore products to finish loading before falling back
        if (productsLoaded) {
          navigateTo('shop', { replace: true, skipScroll: true });
        } else {
          setActiveTab('product');
          setSelectedProduct(null);
        }
        return;
      }

      setActiveTab(parsed.tab);
      setSelectedCategory(parsed.category);
      setSelectedProduct(parsed.product);

      if (scrollOnNavigate) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [navigateTo, productsLoaded]
  );

  // Synchronize complete SEO meta tags, OpenGraph, Twitter cards, Canonical URL & JSON-LD Schema.org
  useEffect(() => {
    applyRouteSeo({
      activeTab,
      language,
      selectedProduct,
      selectedCategory,
      products,
      categories,
    });
    trackPageView(window.location.hash || '#home', document.title);
    if (activeTab === 'product' && selectedProduct) {
      trackEvent('view_item', {
        currency: 'SAR',
        value: selectedProduct.price,
        items: [
          {
            item_id: selectedProduct.id,
            item_name: selectedProduct.title,
            item_category: selectedProduct.category,
            price: selectedProduct.price,
          },
        ],
      });
    }
  }, [activeTab, language, selectedProduct, selectedCategory, products, categories]);

  useEffect(() => {
    initAnalyticsAndVerification();
    syncFromHash(false, true);
    loadProductData();
    loadCategoriesData();
    const unsubscribe = listenToAuth((user) => {
      setCurrentUser(user);
    });
    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle browser/mobile Back & Forward buttons cleanly
  useEffect(() => {
    const handleHashChange = () => {
      const currentHash = window.location.hash;
      if (lastProgrammaticHashRef.current && currentHash === lastProgrammaticHashRef.current) {
        lastProgrammaticHashRef.current = null;
        return;
      }
      lastProgrammaticHashRef.current = null;
      syncFromHash(true, false);
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [syncFromHash]);

  // Re-resolve pending deep-linked product/category URLs once Firestore data finishes loading
  useEffect(() => {
    const currentHash = window.location.hash;
    if (currentHash.startsWith('#product/') || currentHash.startsWith('#shop/')) {
      syncFromHash(false, false);
    }
  }, [products, categories, productsLoaded, syncFromHash]);

  // Save cart to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('rfh_cart_items', JSON.stringify(cartItems));
    } catch (e) {
      console.error(e);
    }
  }, [cartItems]);

  // Cart operations
  const handleAddToCart = (product: Product, quantity = 1) => {
    setCartItems(prev => {
      const existing = prev.find(i => i.product.id === product.id);
      if (existing) {
        return prev.map(i => 
          i.product.id === product.id 
            ? { ...i, quantity: i.quantity + quantity }
            : i
        );
      }
      return [...prev, { product, quantity }];
    });
    setIsCartOpen(true);
    trackEvent('add_to_cart', {
      currency: 'SAR',
      value: product.price * quantity,
      items: [
        {
          item_id: product.id,
          item_name: product.title,
          item_category: product.category,
          price: product.price,
          quantity,
        },
      ],
    });
  };

  const handleUpdateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      handleRemoveItem(productId);
      return;
    }
    setCartItems(prev => prev.map(i => 
      i.product.id === productId ? { ...i, quantity } : i
    ));
  };

  const handleRemoveItem = (productId: string) => {
    setCartItems(prev => prev.filter(i => i.product.id !== productId));
  };

  const handleClearCart = () => {
    setCartItems([]);
  };

  const handleSelectCategoryFromView = (categoryName: string) => {
    justSelectedCategoryRef.current = true;
    queueMicrotask(() => {
      justSelectedCategoryRef.current = false;
    });
    navigateTo('shop', { category: categoryName });
  };

  const handleShopCategoryFilterChange = (categoryName: string) => {
    navigateTo('shop', { category: categoryName, skipScroll: true });
  };

  const handleTabNavigation = (tab: string) => {
    const nextTab = tab as AppTab;
    if (nextTab === 'shop' && justSelectedCategoryRef.current) {
      return;
    }
    navigateTo(nextTab, { category: 'all' });
  };

  const handleOpenProduct = (product: Product) => {
    navigateTo('product', { product });
  };

  const totalCartCount = cartItems.reduce((acc, i) => acc + i.quantity, 0);

  return (
    <div 
      dir={language === 'ar' ? 'rtl' : 'ltr'} 
      className={`min-h-screen flex flex-col bg-[#FAFAF7] text-[#1A2332] ${language === 'ar' ? 'font-sans' : ''}`}
    >
      
      {/* Navigation Header with Marquee, Large Logo, Menu, Language Switcher & Cart */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={handleTabNavigation}
        cartCount={totalCartCount}
        onOpenCart={() => setIsCartOpen(true)}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        categories={categories}
        onSelectCategory={handleSelectCategoryFromView}
        language={language}
        onToggleLanguage={(l) => setLanguage(l)}
      />

      {/* Main Page Routing */}
      <main className="flex-1">
        {activeTab === 'home' && (
          <div>
            {/* Semantic H1 for Homepage SEO & Accessibility (preserves visual layout) */}
            <h1 className="sr-only">
              {language === 'ar'
                ? 'مركز الرياض للأثاث – سرر وغرف نوم فاخرة ومراتب طبية مع توصيل مجاني بالرياض'
                : 'Riyadh Furniture Hub – Luxury Beds, Bedroom Sets & Medicated Mattresses in Riyadh'}
            </h1>
            {/* Full-Size Auto-sliding Banners (4 provided banner images, bottom-right arrows) */}
            <FullHeroSlider 
              onBannerClick={() => navigateTo('shop', { category: 'all' })} 
            />

            {/* Immediately below the banners: Categories Carousel/Bar */}
            <HomeCategoriesBar
              categories={categories}
              selectedCategory={selectedCategory}
              onSelectCategory={handleSelectCategoryFromView}
              onViewAllCategories={() => navigateTo('categories')}
              products={products}
              lang={language}
            />

            {/* Immediately below categories: Featured Products Section */}
            <FeaturedProductsSection
              products={products}
              onSelectProduct={handleOpenProduct}
              onAddToCart={(p) => handleAddToCart(p, 1)}
              onSeeAllClick={() => navigateTo('shop', { category: 'all' })}
              isAdmin={!!currentUser}
              onOpenAdminAdd={() => setIsAdminOpen(true)}
              lang={language}
            />

            {/* Section 3: Home Furniture Banner */}
            <HomeFurnitureBanner 
              onExploreClick={() => navigateTo('shop', { category: 'all' })} 
              lang={language}
            />

            {/* Section 4: Office Furniture Banner (Redesigned with soft light background & gold tones) */}
            <OfficeFurnitureBanner 
              onExploreClick={() => navigateTo('shop', { category: 'all' })} 
              lang={language}
            />

            {/* Section 5: About Business */}
            <AboutSection 
              onShopNowClick={() => navigateTo('shop', { category: 'all' })} 
              lang={language}
            />

            {/* Section 6: Why Choose Us */}
            <WhyChooseUsSection lang={language} />

            {/* Section 7: Bedroom Collection (Single Bedroom Set) */}
            <BedroomCollectionSection 
              onSeeAllClick={() => handleSelectCategoryFromView('Single Bedroom Set')} 
              lang={language}
            />

            {/* Section: Verified Customer Testimonials on Homepage */}
            <TestimonialsSection lang={language} />

            {/* Section 8: Frequently Asked Questions */}
            <FAQSection lang={language} />

            {/* Section 9: Customer Support */}
            <CustomerSupportSection 
              onContactClick={() => navigateTo('contact')} 
              lang={language}
            />

            {/* Section 10: Delivery Banner */}
            <DeliveryBannerSection 
              onLearnMoreClick={() => navigateTo('story')} 
              lang={language}
            />
          </div>
        )}

        {activeTab === 'story' && (
          <OurStoryView 
            onExploreShop={() => navigateTo('shop', { category: 'all' })} 
            lang={language}
          />
        )}

        {activeTab === 'shop' && (
          <ShopView
            products={products}
            selectedCategory={selectedCategory}
            setSelectedCategory={handleShopCategoryFilterChange}
            onSelectProduct={handleOpenProduct}
            onAddToCart={(p) => handleAddToCart(p, 1)}
            isAdmin={!!currentUser}
            onOpenAdminAdd={() => setIsAdminOpen(true)}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            categories={categories}
            lang={language}
          />
        )}

        {activeTab === 'product' && selectedProduct && (
          <ProductDetailView
            product={selectedProduct}
            allProducts={products}
            onBack={() => navigateTo('shop', { category: selectedCategory })}
            onSelectProduct={handleOpenProduct}
            onAddToCart={(p, qty) => handleAddToCart(p, qty)}
            lang={language}
          />
        )}

        {activeTab === 'product' && !selectedProduct && !productsLoaded && (
          <div className="min-h-[60vh] flex items-center justify-center">
            <div className="w-8 h-8 border-2 border-[#C59A3F] border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {activeTab === 'categories' && (
          <CategoriesView
            products={products}
            categories={categories}
            onSelectCategory={handleSelectCategoryFromView}
            lang={language}
          />
        )}

        {activeTab === 'contact' && (
          <ContactView lang={language} />
        )}
      </main>

      {/* Footer (Light Theme, Large Logo, Left-Aligned Links, Admin Link) */}
      <Footer 
        setActiveTab={handleTabNavigation}
        onOpenAdmin={() => setIsAdminOpen(true)}
        lang={language}
      />

      {/* WhatsApp Fixed Button with Phone Number (NO DOT!) */}
      <FloatingWhatsApp isAr={language === 'ar'} />

      {/* Shopping Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cartItems={cartItems}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
      />

      {/* Admin Portal Modal with Multi-Images, Cover Image selector, Duplicate product & Category manager */}
      <AdminPortal
        isOpen={isAdminOpen}
        onClose={() => setIsAdminOpen(false)}
        currentUser={currentUser}
        products={products}
        categories={categories}
        onRefreshProducts={loadProductData}
        onUpdateCategories={(newCats) => setCategories(newCats)}
      />

    </div>
  );
}
