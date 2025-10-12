import { Config } from './Config.mjs';


/**
 * Fetches data from a given URL with exponential backoff for robustness.
 */
async function fetchWithBackoff(url, retries = 3, delay = 1000) {
    for (let i = 0; i < retries; i++) {
        try {
            const response = await fetch(url);
            if (!response.ok) {
                // If it's a 402 error (Payment Required / API quota exceeded), throw immediately
                if (response.status === 402) {
                    throw new Error("API Quota Exceeded. Please check your Spoonacular API key.");
                }
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return await response.json();
        } catch (error) {
            console.warn(`Fetch attempt ${i + 1} failed for ${url}. Retrying in ${delay / 1000}s...`, error);
            if (i === retries - 1) throw error; // Re-throw on last attempt
            await new Promise(resolve => setTimeout(resolve, delay));
            delay *= 2; // Exponential backoff
        }
    }
}

/**
 * Fetches general meal categories from The MealDB.
 */
export async function fetchCategories() {
    return await fetchWithBackoff(Config.MEALDB_CATEGORIES_URL);
}

/**
 * Fetches recipes for a given category using Spoonacular.
 * @param {string} category - The meal category name (e.g., 'Chicken').
 */
export async function fetchRecipesByCategory(category) {
    // Note: We use complexSearch to get the ID and basic info first.
    const url = `https://api.spoonacular.com/recipes/complexSearch?apiKey=${Config.SPOONACULAR_API_KEY}&query=${category}&number=12&addRecipeInformation=true&limitLicense=true`;
    return await fetchWithBackoff(url);
}

/**
 * Fetches detailed recipe information by ID. (NEW)
 * @param {number} id - The unique ID of the recipe.
 */
export async function fetchRecipeDetails(id) {
    const url = `https://api.spoonacular.com/recipes/${id}/information?apiKey=${Config.SPOONACULAR_API_KEY}&includeNutrition=false`;
    return await fetchWithBackoff(url);
}

// Export the utility function as well
export { fetchWithBackoff };
