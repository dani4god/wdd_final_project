import * as API from './Apimodule.mjs';

// DOM element references
export const elements = {
    navButtons: document.querySelectorAll('.nav-item'),
    viewContents: document.querySelectorAll('[data-view-content]'),
    viewTitle: document.getElementById('view-title'),
    sidebar: document.getElementById('sidebar'),
    sidebarOverlay: document.getElementById('sidebar-overlay'),
    openSidebarBtn: document.getElementById('open-sidebar-btn'),
    closeSidebarBtn: document.getElementById('close-sidebar-btn'),
    categoriesGrid: document.getElementById('categories-grid'),
    categoryLoader: document.getElementById('category-loader'),
    categoryError: document.getElementById('category-error'),
    recipesList: document.getElementById('recipes-list'),
    recipesResults: document.getElementById('recipes-results'),
    recipesTitle: document.getElementById('recipes-title'),
    backToCategoriesBtn: document.getElementById('back-to-categories'),
    // Note: recipe-search element is handled directly in app.js
};

/**
 * Switches the active view and updates the header title.
 */
export function switchView(viewName) {
    elements.viewContents.forEach(content => content.style.display = 'none');
    
    const selectedView = document.getElementById(`${viewName}-view`);
    if (selectedView) {
        selectedView.style.display = 'block';
        elements.viewTitle.textContent = viewName.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
    }

    elements.navButtons.forEach(btn => btn.classList.remove('active'));
    const activeButton = document.querySelector(`.nav-item[data-view="${viewName}"]`);
    if (activeButton) {
        activeButton.classList.add('active');
    }
    
    if (viewName === 'recipes') {
        showCategoriesGrid();
    }

    hideSidebar();
}

export function showSidebar() {
    elements.sidebar.classList.add('active');
    elements.sidebarOverlay.style.display = 'block';
}

export function hideSidebar() {
    elements.sidebar.classList.remove('active');
    elements.sidebarOverlay.style.display = 'none';
}

export function showCategoriesGrid() {
    elements.recipesTitle.textContent = 'Recipe Categories';
    elements.categoriesGrid.style.display = 'grid'; 
    elements.recipesList.style.display = 'none';    
    elements.categoryError.style.display = 'none';
}

function showRecipesListView(categoryName) {
    elements.recipesTitle.textContent = `${categoryName} Recipes`;
    elements.categoriesGrid.style.display = 'none'; 
    elements.recipesList.style.display = 'block';   
    elements.categoryError.style.display = 'none';
}

export async function loadInitialCategories() {
    elements.categoryLoader.style.display = 'block';
    elements.categoryError.style.display = 'none';
    elements.categoriesGrid.style.display = 'grid'; 

    try {
        const data = await API.fetchCategories();
        if (data && data.categories) {
            renderCategories(data.categories);
        } else {
            throw new Error("Invalid data structure received from API.");
        }
    } catch (error) {
        console.error("Failed to fetch recipe categories:", error);
        elements.categoryError.style.display = 'block';
        elements.categoriesGrid.style.display = 'block';
    } finally {
        elements.categoryLoader.style.display = 'none';
    }
}

function renderCategories(categories) {
    elements.categoriesGrid.innerHTML = ''; 
    
    categories.forEach(category => {
        const categoryCard = document.createElement('div');
        categoryCard.className = 'category-card';
        categoryCard.innerHTML = `
            <img src="${category.strCategoryThumb}" onerror="this.onerror=null; this.src='https://placehold.co/80x80/cccccc/333333?text=Dish';" alt="${category.strCategory}" class="category-image">
            <h4 class="category-name">${category.strCategory}</h4>
            <p class="category-description">${category.strCategoryDescription.substring(0, 50)}...</p>
        `;
        categoryCard.setAttribute('data-category', category.strCategory);
        elements.categoriesGrid.appendChild(categoryCard);
    });

    showCategoriesGrid();
}

export async function loadRecipes(category) {
    showRecipesListView(category);
    elements.recipesResults.innerHTML = '<div class="spinner"></div>';

    try {
        const data = await API.fetchRecipesByCategory(category);

        if (data && data.results && data.results.length > 0) {
            renderRecipes(data.results);
        } else {
            elements.recipesResults.innerHTML = '<p style="text-align: center; padding: 2rem; color: #888;">No recipes found for this category.</p>';
        }
    } catch (error) {
        console.error("Failed to fetch recipes:", error);
        elements.recipesResults.innerHTML = '<p class="error-message" style="display:block; grid-column: initial;">Failed to load recipes. Check API key or network connection.</p>';
    }
}

function renderRecipes(recipes) {
    elements.recipesResults.innerHTML = ''; // Clear loader
    
    recipes.forEach(recipe => {
        const time = recipe.readyInMinutes ? `${recipe.readyInMinutes} min` : 'N/A';
        const servings = recipe.servings ? `${recipe.servings} servings` : 'N/A';
        
        const recipeCard = document.createElement('div');
        recipeCard.className = 'recipe-card';
        recipeCard.setAttribute('data-recipe-id', recipe.id); 
        recipeCard.innerHTML = `
            <img src="${recipe.image || 'https://placehold.co/100x100/cccccc/333333?text=Dish'}" 
                 onerror="this.onerror=null; this.src='https://placehold.co/100x100/cccccc/333333?text=Dish';" 
                 alt="${recipe.title}" class="recipe-image">
            <div class="recipe-info">
                <h4 class="recipe-title">${recipe.title}</h4>
                <div class="recipe-meta">
                    <span style="display:flex; align-items:center;">
                        <span data-lucide="clock" class="w-4 h-4" style="margin-right: 0.25rem;"></span>${time}
                    </span>
                    <span style="display:flex; align-items:center;">
                        <span data-lucide="users" class="w-4 h-4" style="margin-right: 0.25rem;"></span>${servings}
                    </span>
                </div>
            </div>
        `;
        elements.recipesResults.appendChild(recipeCard);
    });
    // @ts-ignore
    lucide.createIcons(); // Re-initialize icons for new content
}
