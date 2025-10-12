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
    recipeDetailsContainer: document.getElementById('recipe-details-container'),
    recipeDetailsContent: document.getElementById('recipe-details-content'),
    calendarGrid: document.getElementById('calendar-grid'), // NEW
    recipeSearch: document.getElementById('recipe-search'),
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
    } else if (viewName === 'meal-plan') {
        // Initialize or re-render the calendar when switching to meal plan view
        renderCalendar();
    }

    // Hide recipe details and sidebar when changing views
    toggleRecipeDetails(false);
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
    elements.recipeSearch.value = ''; // Clear search when returning to categories
    toggleRecipeDetails(false); // Ensure details are hidden
}

export function showRecipesListView(categoryName) {
    elements.recipesTitle.textContent = `${categoryName} Recipes`;
    elements.categoriesGrid.style.display = 'none'; 
    elements.recipesList.style.display = 'block';   
    elements.categoryError.style.display = 'none';
    toggleRecipeDetails(false); // Ensure details are hidden
}

// --- CATEGORY LOADING ---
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

// --- RECIPE LIST LOADING ---
export async function loadRecipes(query, isCategory = true) {
    const title = isCategory ? `${query} Recipes` : `Search Results for "${query}"`;
    showRecipesListView(title);
    elements.recipesResults.innerHTML = '<div class="spinner"></div>';

    try {
        const data = await API.fetchRecipesByCategory(query);

        if (data && data.results && data.results.length > 0) {
            renderRecipes(data.results);
        } else {
            elements.recipesResults.innerHTML = '<p style="text-align: center; padding: 2rem; color: #888;">No recipes found for this query.</p>';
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

// --- RECIPE DETAIL VIEW (NEW) ---

/**
 * Renders the full details of a single recipe into the dedicated details container.
 * @param {object} recipe - The detailed recipe object from Spoonacular API.
 */
export function renderRecipeDetails(recipe) {
    const content = elements.recipeDetailsContent;
    content.innerHTML = ''; // Clear previous content

    const ingredientsList = recipe.extendedIngredients.map(ing => 
        `<li>${ing.original}</li>`
    ).join('');

    // Safely extract instructions, handling null or missing fields
    let instructionsHtml = '';
    if (recipe.instructions) {
        // Simple HTML string clean-up for the instructions (Spoonacular often returns HTML)
        const instructionsText = recipe.instructions
            .replace(/<\/?ol>/g, '')
            .replace(/<\/?li>/g, '<li>')
            .replace(/<\/?b>/g, '<b>')
            .replace(/<\/?a[^>]*>/g, '');
        instructionsHtml = instructionsText;
    } else if (recipe.analyzedInstructions && recipe.analyzedInstructions.length > 0) {
        // Fallback to step-by-step list
        instructionsHtml = `<ol>${recipe.analyzedInstructions[0].steps.map(step => `<li>${step.step}</li>`).join('')}</ol>`;
    } else {
        instructionsHtml = '<p>Instructions are currently unavailable for this recipe.</p>';
    }

    content.innerHTML = `
        <img src="${recipe.image || 'https://placehold.co/400x300/cccccc/333333?text=Recipe'}" 
             alt="${recipe.title}" class="detail-image">
        <h2 class="detail-title">${recipe.title}</h2>
        
        <div class="detail-meta">
            <span>
                <span data-lucide="clock" class="w-4 h-4"></span>
                ${recipe.readyInMinutes || 'N/A'} min
            </span>
            <span>
                <span data-lucide="users" class="w-4 h-4"></span>
                ${recipe.servings || 'N/A'} servings
            </span>
            <span>
                <span data-lucide="heart" class="w-4 h-4"></span>
                ${recipe.aggregateLikes || '0'} likes
            </span>
        </div>

        <div class="detail-tabs">
            <button class="detail-tab active" data-tab="ingredients">Ingredients</button>
            <button class="detail-tab" data-tab="instructions">Instructions</button>
            <button class="detail-tab" data-tab="summary">Summary</button>
        </div>

        <div id="ingredients-panel" class="detail-panel active-panel">
            <h4 style="margin-top: 0;">Ingredients (${recipe.extendedIngredients.length})</h4>
            <ul class="detail-list">${ingredientsList}</ul>
        </div>
        
        <div id="instructions-panel" class="detail-panel">
            <h4 style="margin-top: 0;">Preparation Steps</h4>
            <div class="instructions-content">${instructionsHtml}</div>
        </div>

        <div id="summary-panel" class="detail-panel">
            <h4 style="margin-top: 0;">Summary</h4>
            <p>${recipe.summary ? recipe.summary.replace(/<\/?b>/g, '<b>').replace(/<\/?a[^>]*>/g, '') : 'No summary available.'}</p>
        </div>

        <button class="add-to-meal-btn" data-recipe-id="${recipe.id}" data-recipe-title="${recipe.title}">
            <span data-lucide="calendar-plus" class="w-5 h-5"></span> Add to Meal Plan
        </button>
    `;
    // @ts-ignore
    lucide.createIcons(); // Re-initialize icons
    toggleRecipeDetails(true);
}

/**
 * Toggles the visibility and transition of the recipe details container. (NEW)
 * @param {boolean} show - True to show, False to hide.
 */
export function toggleRecipeDetails(show) {
    if (show) {
        elements.recipeDetailsContainer.classList.add('active');
        document.body.style.overflow = 'hidden'; // Prevent scrolling background
    } else {
        elements.recipeDetailsContainer.classList.remove('active');
        document.body.style.overflow = '';
    }
}

// --- CALENDAR VIEW (NEW) ---

/**
 * Renders the basic static structure for the meal planning calendar.
 */
export function renderCalendar() {
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    
    // Clear existing content
    elements.calendarGrid.innerHTML = '';

    // Create a row for the day headers
    const headerRow = document.createElement('div');
    headerRow.className = 'calendar-row header-row';
    days.forEach(day => {
        headerRow.innerHTML += `<div class="calendar-cell header-cell">${day}</div>`;
    });
    elements.calendarGrid.appendChild(headerRow);

    // Create placeholders for meal slots (e.g., 3 meals per day)
    const mealTimes = ['Breakfast', 'Lunch', 'Dinner'];

    mealTimes.forEach(meal => {
        const mealRow = document.createElement('div');
        mealRow.className = 'calendar-row meal-row';
        
        days.forEach(day => {
            const cellId = `${day.toLowerCase()}-${meal.toLowerCase()}`;
            mealRow.innerHTML += `
                <div class="calendar-cell meal-cell" id="${cellId}" data-day="${day}" data-meal="${meal}">
                    <div class="meal-label">${meal}</div>
                    <div class="meal-slot">
                        <p class="meal-placeholder">Tap to add...</p>
                    </div>
                </div>
            `;
        });
        elements.calendarGrid.appendChild(mealRow);
    });
}
