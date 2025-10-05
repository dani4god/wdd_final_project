import { Config } from './Config.mjs';


/**
 * Fetches data from a given URL with exponential backoff for robustness.
 */
async function fetchWithBackoff(url, retries = 3, delay = 1000) {
    for (let i = 0; i < retries; i++) {
        try {
            const response = await fetch(url);
            if (!response.ok) {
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
    const url = `https://api.spoonacular.com/recipes/complexSearch?apiKey=${Config.SPOONACULAR_API_KEY}&query=${category}&number=12&addRecipeInformation=true&limitLicense=true`;
    return await fetchWithBackoff(url);
}

// Export the utility function as well
export { fetchWithBackoff };
