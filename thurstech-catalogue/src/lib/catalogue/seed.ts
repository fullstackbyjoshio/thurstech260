import type { Product } from './types';

/** Local preview data (the six SKUs from Thurstech_HVAC_Product_SKU_Pricing.xlsx). Used only in `astro dev` when Supabase env vars are missing. */
export const SEED_PRODUCTS: Product[] = [
  {
    id: 'TT-HVAC-001', sku: 'TT-HVAC-001', slug: 'tt-hvac-001', name: '1.5HP Inverter Wall-Mounted Split Indoor Air Handler',
    brand: null, category: 'Indoor Split Units', modelNumber: null, price: 285000, priceMode: 'fixed', quantity: 20,
    availability: 'available', displaySize: 'M', featured: false, sortOrder: 1, shortDescription: null, description: null, warranty: null,
    images: ['/products/TT-HVAC-001.jpeg'],
    specs: [
      { label: 'Horsepower', value: '1.5', unit: 'HP', group: 'Performance' },
      { label: 'Technology', value: 'Inverter', group: 'Performance' },
      { label: 'Installation type', value: 'Wall-mounted', group: 'Installation' },
    ],
  },
  {
    id: 'TT-HVAC-002', sku: 'TT-HVAC-002', slug: 'tt-hvac-002', name: '2.0HP Split-System Air Conditioner Outdoor Condenser Unit',
    brand: null, category: 'Outdoor Condensers', modelNumber: null, price: 420000, priceMode: 'fixed', quantity: 20,
    availability: 'available', displaySize: 'L', featured: false, sortOrder: 2, shortDescription: null, description: null, warranty: null,
    images: ['/products/TT-HVAC-002.jpeg'],
    specs: [{ label: 'Horsepower', value: '2.0', unit: 'HP' }],
  },
  {
    id: 'TT-HVAC-003', sku: 'TT-HVAC-003', slug: 'tt-hvac-003', name: 'Wi-Fi Programmable Digital HVAC Wall Thermostat',
    brand: null, category: 'Smart Controls & Thermostats', modelNumber: null, price: 85000, priceMode: 'fixed', quantity: 10,
    availability: 'available', displaySize: 'S', featured: false, sortOrder: 3, shortDescription: null, description: null, warranty: null,
    images: ['/products/TT-HVAC-003.jpeg'],
    specs: [{ label: 'Connectivity', value: 'Wi-Fi' }, { label: 'Control', value: 'Programmable digital' }],
  },
  {
    id: 'TT-HVAC-004', sku: 'TT-HVAC-004', slug: 'tt-hvac-004', name: 'High-Efficiency Dual-Stage Gas Furnace Cabinet',
    brand: null, category: 'Heating & Furnaces', modelNumber: null, price: 1150000, priceMode: 'fixed', quantity: 20,
    availability: 'available', displaySize: 'XL', featured: false, sortOrder: 4, shortDescription: null, description: null, warranty: null,
    images: ['/products/TT-HVAC-004.jpeg'],
    specs: [{ label: 'Heating stages', value: 'Dual-stage' }, { label: 'Fuel', value: 'Gas' }],
  },
  {
    id: 'TT-HVAC-005', sku: 'TT-HVAC-005', slug: 'tt-hvac-005', name: 'All-Season Inverter Outdoor Heat Pump Unit',
    brand: null, category: 'Heat Pumps', modelNumber: null, price: 1350000, priceMode: 'fixed', quantity: 20,
    availability: 'available', displaySize: 'L', featured: false, sortOrder: 5, shortDescription: null, description: null, warranty: null,
    images: ['/products/TT-HVAC-005.webp'],
    specs: [{ label: 'Technology', value: 'Inverter' }, { label: 'Operating mode', value: 'All-season heating and cooling' }],
  },
  {
    id: 'TT-HVAC-006', sku: 'TT-HVAC-006', slug: 'tt-hvac-006', name: 'Whole-Home Ducted HEPA Air Purifier & Filtration Unit',
    brand: null, category: 'Air Filtration & Purification', modelNumber: null, price: 480000, priceMode: 'fixed', quantity: 20,
    availability: 'available', displaySize: 'M', featured: false, sortOrder: 6, shortDescription: null, description: null, warranty: null,
    images: ['/products/TT-HVAC-006.webp'],
    specs: [{ label: 'Filtration', value: 'HEPA' }, { label: 'Installation type', value: 'Ducted' }],
  },
];
