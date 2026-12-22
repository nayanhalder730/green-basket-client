export type AssistantRole = "user" | "assistant";

export interface AssistantHistoryMessage {
  role: AssistantRole;
  content: string;
}

export interface AssistantRequest {
  message: string;
  history?: AssistantHistoryMessage[];
}

export interface AssistantProduct {
  id: string;
  name: string;
  category: string;
  description: string;
  price: number;
  discountPrice: number | null;
  unit: string;
  stock: number;
  store: {
    id: string;
    name: string;
    slug: string;
  };
}

export interface AssistantRecommendation {
  product: AssistantProduct;
  reason: string;
}

export interface AssistantAlternative {
  unavailableProduct: AssistantProduct;
  product: AssistantProduct;
  reason: string;
}

export type AssistantIngredientAvailability =
  | "available"
  | "out_of_stock"
  | "not_listed";

export interface AssistantIngredient {
  name: string;
  quantity: string;
  availability: AssistantIngredientAvailability;
  product: AssistantProduct | null;
}

export interface AssistantMeal {
  name: string;
  description: string;
  ingredients: AssistantIngredient[];
}

export type AssistantGroceryListItem = AssistantIngredient;

export interface AssistantResponseData {
  reply: string;
  recommendations: AssistantRecommendation[];
  unavailableProducts: AssistantProduct[];
  alternatives: AssistantAlternative[];
  meals: AssistantMeal[];
  groceryList: AssistantGroceryListItem[];
}
