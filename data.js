// Default seed data derived from "Protein Intake Cal.xlsx"
// Users can customize every food, target, price, and budget item inside the app.
// Changes are persisted automatically in browser localStorage.

window.DEFAULT_DATA = {
  settings: {
    proteinTarget: 158,   // From Excel Sheet1 row 26
    calorieTarget: 2200,  // Default starter target (editable in Settings)
    carbTarget: 220,
    fatTarget: 70,
    currency: 'CHF',
    showMacroDetails: true,
    theme: 'light'
  },

  categories: [
    { id: 'supplements', name: 'Supplements', icon: '⚡' },
    { id: 'dairy',       name: 'Dairy',       icon: '🥛' },
    { id: 'protein',     name: 'Meat, Fish & Eggs', icon: '🍗' },
    { id: 'carbs_fats',  name: 'Carbs, Legumes & Fats', icon: '🍚' },
    { id: 'custom',      name: 'Custom Foods', icon: '✨' }
  ],

  // All macros & costs are expressed per `baseQty` units (100g, 100ml, or 1 egg).
  foods: [
    // --- Supplements ---
    {
      id: 'protein-powder',
      name: 'Protein Powder',
      category: 'supplements',
      unit: 'g',
      baseQty: 100,
      defaultPortion: 50,
      protein: 80.0,
      calories: 385,
      carbs: 6.0,
      fat: 4.5,
      costPerBase: 3.19, // 31.9 CHF / 1 kg
      note: '31.9 CHF / 1 kg (adjust protein % to match your brand)'
    },
    {
      id: 'collagen-powder',
      name: 'Collagen Powder',
      category: 'supplements',
      unit: 'g',
      baseQty: 100,
      defaultPortion: 20,
      protein: 90.0,
      calories: 360,
      carbs: 0.0,
      fat: 0.0,
      costPerBase: 0,
      note: 'Excel reference: 20g portion = 18g protein'
    },

    // --- Dairy ---
    {
      id: 'milk',
      name: 'Milk',
      category: 'dairy',
      unit: 'ml',
      baseQty: 100,
      defaultPortion: 100,
      protein: 3.0,
      calories: 64,
      carbs: 4.8,
      fat: 3.6,
      costPerBase: 0,
      note: 'Excel reference: 100ml = 3g protein'
    },
    {
      id: 'yogurt',
      name: 'Yogurt',
      category: 'dairy',
      unit: 'g',
      baseQty: 100,
      defaultPortion: 100,
      protein: 4.6,
      calories: 61,
      carbs: 4.7,
      fat: 3.3,
      costPerBase: 0.34, // 1.7 CHF / 500g (corrected from Excel's 0.17)
      note: '1.7 CHF / 500g (= 0.34 CHF / 100g)'
    },
    {
      id: 'cottage-cheese',
      name: 'Cottage Cheese',
      category: 'dairy',
      unit: 'g',
      baseQty: 100,
      defaultPortion: 100,
      protein: 10.0,
      calories: 98,
      carbs: 3.4,
      fat: 4.3,
      costPerBase: 0.58, // 4.35 CHF / 750g
      note: '4.35 CHF / 750g'
    },
    {
      id: 'mozzarella',
      name: 'Mozzarella',
      category: 'dairy',
      unit: 'g',
      baseQty: 100,
      defaultPortion: 100,
      protein: 20.0,
      calories: 280,
      carbs: 2.2,
      fat: 21.0,
      costPerBase: 0,
      note: 'High protein cheese'
    },
    {
      id: 'quark',
      name: 'Quark',
      category: 'dairy',
      unit: 'g',
      baseQty: 100,
      defaultPortion: 100,
      protein: 10.0,
      calories: 68,
      carbs: 4.0,
      fat: 0.2,
      costPerBase: 0.30, // 1.5 CHF / 500g (corrected from Excel's 0.25)
      note: '1.5 CHF / 500g (= 0.30 CHF / 100g)'
    },

    // --- Meat, Fish & Eggs ---
    {
      id: 'chicken-breast',
      name: 'Chicken Breast',
      category: 'protein',
      unit: 'g',
      baseQty: 100,
      defaultPortion: 150,
      protein: 31.0,
      calories: 165,
      carbs: 0.0,
      fat: 3.6,
      costPerBase: 0,
      note: 'Cooked, skinless'
    },
    {
      id: 'chicken-leg',
      name: 'Chicken Leg',
      category: 'protein',
      unit: 'g',
      baseQty: 100,
      defaultPortion: 150,
      protein: 27.0,
      calories: 184,
      carbs: 0.0,
      fat: 8.2,
      costPerBase: 0,
      note: 'Cooked meat'
    },
    {
      id: 'egg',
      name: 'Egg',
      category: 'protein',
      unit: 'egg',
      baseQty: 1,
      defaultPortion: 2,
      protein: 5.0,
      calories: 68,
      carbs: 0.4,
      fat: 4.8,
      costPerBase: 0,
      note: 'Excel reference: 1 egg = 5g protein'
    },
    {
      id: 'sausage',
      name: 'Sausage',
      category: 'protein',
      unit: 'g',
      baseQty: 100,
      defaultPortion: 100,
      protein: 13.0,
      calories: 300,
      carbs: 2.0,
      fat: 27.0,
      costPerBase: 0,
      note: ''
    },
    {
      id: 'chicken-liver',
      name: 'Chicken Liver',
      category: 'protein',
      unit: 'g',
      baseQty: 100,
      defaultPortion: 100,
      protein: 26.0,
      calories: 167,
      carbs: 0.9,
      fat: 6.5,
      costPerBase: 0,
      note: 'Nutrient-dense organ meat'
    },
    {
      id: 'salmon',
      name: 'Salmon',
      category: 'protein',
      unit: 'g',
      baseQty: 100,
      defaultPortion: 100,
      protein: 20.0,
      calories: 208,
      carbs: 0.0,
      fat: 13.0,
      costPerBase: 0,
      note: 'Rich in omega-3'
    },

    // --- Carbs, Legumes & Fats ---
    {
      id: 'rice-cooked',
      name: 'Rice (Cooked)',
      category: 'carbs_fats',
      unit: 'g',
      baseQty: 100,
      defaultPortion: 200,
      protein: 2.7,
      calories: 130,
      carbs: 28.2,
      fat: 0.3,
      costPerBase: 0,
      note: 'Default portion: 200g cooked'
    },
    {
      id: 'lentil-cooked',
      name: 'Lentil (Cooked)',
      category: 'carbs_fats',
      unit: 'g',
      baseQty: 100,
      defaultPortion: 100,
      protein: 9.0,
      calories: 116,
      carbs: 20.1,
      fat: 0.4,
      costPerBase: 0.09, // 4.5 CHF / 2kg dry = 0.225 CHF/100g dry, ~40g dry => 100g cooked
      note: '100g cooked ≈ 40g dry (4.5 CHF / 2kg dry)'
    },
    {
      id: 'nuts',
      name: 'Nuts',
      category: 'carbs_fats',
      unit: 'g',
      baseQty: 100,
      defaultPortion: 15,
      protein: 15.0,
      calories: 607,
      carbs: 21.0,
      fat: 54.0,
      costPerBase: 0,
      note: 'Default portion: 15g handful'
    },
    {
      id: 'sweet-potato',
      name: 'Sweet Potato',
      category: 'carbs_fats',
      unit: 'g',
      baseQty: 100,
      defaultPortion: 100,
      protein: 1.6,
      calories: 86,
      carbs: 20.1,
      fat: 0.1,
      costPerBase: 0,
      note: ''
    },
    {
      id: 'avocado',
      name: 'Avocado',
      category: 'carbs_fats',
      unit: 'g',
      baseQty: 100,
      defaultPortion: 100,
      protein: 2.0,
      calories: 160,
      carbs: 8.5,
      fat: 14.7,
      costPerBase: 0,
      note: ''
    }
  ],

  // Sheet2: Protein powder bag cost calculator defaults
  powderCalc: {
    bagGrams: 1000,
    unitCost: 25.90,
    dailyGrams: 80
  },

  // Sheet2: Monthly budget defaults (editable)
  budget: [
    { id: 'b-protein',    name: 'Protein Powder', amount: 75 },
    { id: 'b-supplement', name: 'Supplements',    amount: 50 },
    { id: 'b-other',      name: 'Other / Custom', amount: 100 }
  ],

  // Personal historical logs omitted for public web hosting.\r\n  // Use Settings & Data -> Import JSON Backup to load your local protein-data.json.\r\n  logs: {}\r\n};\r\n