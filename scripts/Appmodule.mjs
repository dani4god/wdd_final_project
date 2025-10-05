import * as UI from './UImodule.mjs';
// Note: We don't need to import API here, as UI module handles that dependency.

/**
 * Attaches all necessary event listeners (navigation, mobile menu, category clicks).
 */
function setupEventListeners() {
    const { navButtons, openSidebarBtn, closeSidebarBtn, sidebarOverlay, backToCategoriesBtn, categoriesGrid, recipesResults } = UI.elements;

    // Main Navigation
    navButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            e.preventDefault();
            const viewName = button.getAttribute('data-view');
            if (viewName) {
                UI.switchView(viewName);
            }
        });
    });

    // Mobile Sidebar Toggles
    openSidebarBtn.addEventListener('click', UI.showSidebar);
    closeSidebarBtn.addEventListener('click', UI.hideSidebar);
    sidebarOverlay.addEventListener('click', UI.hideSidebar);

    // Back Button (Recipes View)
    backToCategoriesBtn.addEventListener('click', UI.showCategoriesGrid);

    // Category Click Listener (Delegated)
    categoriesGrid.addEventListener('click', (e) => {
        const categoryCard = e.target.closest('.category-card');
        if (categoryCard) {
            const categoryName = categoryCard.getAttribute('data-category');
            if (categoryName) {
                UI.loadRecipes(categoryName);
            }
        }
    });

    // Recipe Card Click Listener (Future feature)
    recipesResults.addEventListener('click', (e) => {
        const recipeCard = e.target.closest('.recipe-card');
        if (recipeCard) {
            const recipeId = recipeCard.getAttribute('data-recipe-id');
            const recipeTitle = recipeCard.querySelector('.recipe-title').textContent;
            console.log(`Future feature: Show details for Recipe ID: ${recipeId} (${recipeTitle})`);
        }
    });
    
    // Recipe Search Input Listener (Future feature)
    document.getElementById('recipe-search').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            const query = e.target.value.trim();
            if (query) {
                console.log(`Future feature: Search for recipes by ingredients/name: ${query}`);
            }
        }
    });
}

/**
 * Main initialization function called on window load.
 */
function initialize() {
    // 1. Setup UI and Events
    setupEventListeners();
    // @ts-ignore
    lucide.createIcons(); // Initialize Lucide Icons
    
    // 2. Start on Dashboard
    UI.switchView('dashboard');
    
    // 3. Load initial data (Categories)
    UI.loadInitialCategories();
}

// Register the initialize function to run when the page content is fully loaded
window.addEventListener('load', initialize);
