import * as UI from './UImodule.mjs';
import * as API from './Apimodule.mjs'
// Note: We don't need to import API here, as UI module handles that dependency.

/**
 * Attaches all necessary event listeners (navigation, mobile menu, category clicks).
 */
let currentRecipeToAdd = null;


function setupEventListeners() {
    const { 
        navButtons, openSidebarBtn, closeSidebarBtn, sidebarOverlay, 
        backToCategoriesBtn, categoriesGrid, recipesResults, 
        recipeDetailsContainer, recipeDetailsContent, recipeSearch,
        calendarGrid // Added reference to the calendar container
    } = UI.elements;

    // --- Core Navigation ---
    navButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            e.preventDefault();
            const viewName = button.getAttribute('data-view');
            if (viewName) {
                UI.switchView(viewName);
            }
        });
    });

    // --- Sidebar Toggles ---
    openSidebarBtn.addEventListener('click', UI.showSidebar);
    closeSidebarBtn.addEventListener('click', UI.hideSidebar);
    sidebarOverlay.addEventListener('click', UI.hideSidebar);

    // --- Recipes View Handlers ---
    backToCategoriesBtn.addEventListener('click', UI.showCategoriesGrid);

    // Category Click Listener (Delegated)
    categoriesGrid.addEventListener('click', (e) => {
        const categoryCard = e.target.closest('.category-card');
        if (categoryCard) {
            const categoryName = categoryCard.getAttribute('data-category');
            if (categoryName) {
                UI.loadRecipes(categoryName, true);
            }
        }
    });

    // Recipe Search Input Listener (Added check for existence)
    if (recipeSearch) {
        recipeSearch.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                const query = e.target.value.trim();
                if (query) {
                    UI.loadRecipes(query, false); // load as search results
                }
            }
        });
    }

    // Recipe Card Click Listener (Delegated) - Loads Recipe Details
    recipesResults.addEventListener('click', async (e) => {
        const recipeCard = e.target.closest('.recipe-card');
        if (recipeCard) {
            const recipeId = recipeCard.getAttribute('data-recipe-id');
            const recipeTitle = recipeCard.querySelector('.recipe-title').textContent;
            
            recipeDetailsContent.innerHTML = '<div class="spinner"></div>';
            UI.toggleRecipeDetails(true); // Show loader immediately

            try {
                // Fetch details and render them
                const details = await API.fetchRecipeDetails(recipeId);
                UI.renderRecipeDetails(details);
            } catch (error) {
                console.error("Error fetching recipe details:", error);
                recipeDetailsContent.innerHTML = `
                    <h2 class="detail-title">Error</h2>
                    <p>Could not load details for "${recipeTitle}". Please try again later or check API key.</p>
                `;
            }
        }
    });

    // --- Recipe Details View Handlers ---
    
    // Close button for details view
    document.getElementById('close-details-btn').addEventListener('click', () => {
        UI.toggleRecipeDetails(false);
    });

    // Tab switching for ingredients/instructions/summary AND 'Add to Meal Plan'
    recipeDetailsContainer.addEventListener('click', (e) => {
        const tabButton = e.target.closest('.detail-tab');
        if (tabButton) {
            // Remove active state from all tabs and panels
            recipeDetailsContainer.querySelectorAll('.detail-tab').forEach(btn => btn.classList.remove('active'));
            recipeDetailsContainer.querySelectorAll('.detail-panel').forEach(panel => panel.classList.remove('active-panel'));
            
            // Add active state to selected tab and corresponding panel
            tabButton.classList.add('active');
            const targetPanelId = tabButton.getAttribute('data-tab') + '-panel';
            const targetPanel = document.getElementById(targetPanelId);
            if (targetPanel) {
                targetPanel.classList.add('active-panel');
            }
        }
        
        // Handle "Add to Meal Plan" button (Core Meal Selection Logic)
        const addMealBtn = e.target.closest('.add-to-meal-btn');
        if (addMealBtn) {
            const id = addMealBtn.getAttribute('data-recipe-id');
            const title = addMealBtn.getAttribute('data-recipe-title');
            
            // 1. Store the recipe globally for placement on the calendar
            currentRecipeToAdd = { id, title };

            // 2. Close the detail view
            UI.toggleRecipeDetails(false); 

            // 3. Switch to the Meal Plan view (where the user chooses a slot)
            UI.switchView('meal-plan');
            
            // 4. Notify the user what to do next 
            alertUser(`Ready to schedule "${title}". Now, click on a meal slot in the calendar to place it.`);
        }
    });

    // --- Meal Plan View Handlers (Calendar Event Creation) ---
    calendarGrid.addEventListener('click', (e) => {
        const mealCell = e.target.closest('.meal-cell');
        
        if (mealCell && currentRecipeToAdd) {
            const day = mealCell.getAttribute('data-day');
            const meal = mealCell.getAttribute('data-meal');
            const slot = mealCell.querySelector('.meal-slot');
            
            // 1. Create the meal event object (for future Firestore saving)
            const newMeal = {
                id: currentRecipeToAdd.id,
                title: currentRecipeToAdd.title,
                day: day,
                meal: meal
            };
            
            // 2. Visually update the slot (Simulates 'creating the event')
            slot.innerHTML = `
                <div class="scheduled-meal-item" data-id="${newMeal.id}">
                    <p class="meal-title-text">${newMeal.title}</p>
                    <button class="remove-meal-btn" data-id="${newMeal.id}" style="background: none; border: none; padding: 0; color: #dc3545; cursor: pointer; margin-left: 0.5rem; line-height: 1;">
                        <span data-lucide="x" class="w-4 h-4"></span>
                    </button>
                </div>
            `;
            // Re-style the slot content for better visibility
            slot.style.display = 'flex';
            slot.style.alignItems = 'center';
            slot.style.justifyContent = 'space-between';
            slot.style.padding = '0.5rem 0.75rem';
            slot.querySelector('.meal-title-text').style.margin = '0';
            
            // @ts-ignore
            lucide.createIcons();
            
            // 3. Reset the global state and provide feedback
            currentRecipeToAdd = null;
            console.log('EVENT CREATED:', newMeal);
            alertUser(`Successfully added "${newMeal.title}" to ${day}'s ${meal}!`);
        } else if (mealCell && !currentRecipeToAdd) {
             // Handle existing meal click or empty click (Future: opens modal to search/add)
             console.log(`Clicked on ${mealCell.getAttribute('data-day')} ${mealCell.getAttribute('data-meal')}.`);
        }

        // Handle removal of a meal from the slot
        const removeBtn = e.target.closest('.remove-meal-btn');
        if(removeBtn) {
            const mealSlot = removeBtn.closest('.meal-slot');
            if(mealSlot) {
                const title = mealSlot.querySelector('.meal-title-text')?.textContent || 'This Meal';
                // Reset styling
                mealSlot.style.display = 'block';
                mealSlot.style.justifyContent = 'initial';
                mealSlot.style.padding = '0.5rem';
                mealSlot.innerHTML = '<p class="meal-placeholder">Tap to add...</p>';
                alertUser(`${title} removed from plan.`);
            }
        }
    });


    // --- Utility Function ---
    function alertUser(message) {
        // Since we can't use alert(), we log and update the UI in a friendly way (future improvement: custom modal)
        console.log("USER ALERT:", message);
    }
}

/**
 * Main initialization function called on window load.
 */
function initialize() {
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
