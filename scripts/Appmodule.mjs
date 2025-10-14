import * as UI from './UImodule.mjs';
import * as API from './Apimodule.mjs';
import { initializeApp } from 'firebase/app';
import { firebaseConfig, appId as configAppId } from './Config.mjs';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { 
    getFirestore, 
    collection, 
    doc, 
    addDoc, 
    deleteDoc, 
    onSnapshot,
    serverTimestamp,
    setLogLevel 
} from 'firebase/firestore';

let db = null;
let auth = null;
let userId = null;
let appId = null;
let isAuthReady = false;
let currentRecipeToAdd = null;

// --- FIRESTORE HELPERS ---

function getMealsCollectionRef() {
    if (!db || !userId || !appId) return null;
    return collection(db, `artifacts/${appId}/users/${userId}/meals`);
}

async function saveMealToFirestore(meal) {
    const colRef = getMealsCollectionRef();
    if (!colRef) return UI.alertUser("Error: Database not ready.");

    const newMeal = {
        recipeId: meal.id, 
        title: meal.title,
        day: meal.day,
        meal: meal.meal,
        timestamp: serverTimestamp()
    };

    try {
        await addDoc(colRef, newMeal);
        UI.alertUser(`Successfully added "${meal.title}" to ${meal.day}'s ${meal.meal}!`);
    } catch (error) {
        console.error("Error saving meal to Firestore:", error);
        UI.alertUser("Error saving meal plan. Check console for details.");
    }
}

async function deleteMealFromFirestore(firestoreId, title) {
    const colRef = getMealsCollectionRef();
    if (!colRef) return UI.alertUser("Error: Database not ready for deletion.");

    try {
        const docRef = doc(colRef, firestoreId);
        await deleteDoc(docRef);
        UI.alertUser(`${title} removed from plan.`);
    } catch (error) {
        console.error("Error deleting meal from Firestore:", error);
        UI.alertUser("Error deleting meal. Check console for details.");
    }
}

function streamMeals() {
    const colRef = getMealsCollectionRef();
    if (!colRef) return console.warn("Firestore not initialized for streaming.");

    onSnapshot(colRef, (snapshot) => {
        const meals = [];
        snapshot.forEach((doc) => {
            meals.push({
                firestoreId: doc.id,
                ...doc.data()
            });
        });
        
        UI.renderCalendar(meals);
        
    }, (error) => {
        console.error("Error streaming meal data:", error);
        UI.alertUser("Failed to load real-time meal plan.");
    });
}

// --- EVENT LISTENERS ---

function setupEventListeners() {
    const { 
        navButtons, openSidebarBtn, closeSidebarBtn, sidebarOverlay, 
        backToCategoriesBtn, categoriesGrid, recipesResults, 
        recipeDetailsContainer, recipeDetailsContent, recipeSearch,
        calendarGrid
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

    // Category Click Listener
    categoriesGrid.addEventListener('click', (e) => {
        const categoryCard = e.target.closest('.category-card');
        if (categoryCard) {
            const categoryName = categoryCard.getAttribute('data-category');
            if (categoryName) {
                UI.loadRecipes(categoryName, true);
            }
        }
    });

    // Recipe Search Input Listener
    if (recipeSearch) {
        recipeSearch.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                const query = e.target.value.trim();
                if (query) {
                    UI.loadRecipes(query, false);
                }
            }
        });
    }

    // Recipe Card Click Listener - Loads Recipe Details
    recipesResults.addEventListener('click', async (e) => {
        const recipeCard = e.target.closest('.recipe-card');
        if (recipeCard) {
            const recipeId = recipeCard.getAttribute('data-recipe-id');
            const recipeTitle = recipeCard.querySelector('.recipe-title').textContent;
            
            recipeDetailsContent.innerHTML = '<div class="spinner"></div>';
            UI.toggleRecipeDetails(true); 

            try {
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
            // Tab switching logic
            recipeDetailsContainer.querySelectorAll('.detail-tab').forEach(btn => btn.classList.remove('active'));
            recipeDetailsContainer.querySelectorAll('.detail-panel').forEach(panel => panel.classList.remove('active-panel'));
            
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

            // 3. Switch to the Meal Plan view 
            UI.switchView('meal-plan');
            
            // 4. Notify the user what to do next 
            UI.alertUser(`Ready to schedule "${title}". Now, click on a meal slot in the calendar to place it.`);
        }
    });

    // --- Meal Plan View Handlers (Calendar Event Creation/Deletion) ---
    calendarGrid.addEventListener('click', (e) => {
        const mealCell = e.target.closest('.meal-cell');
        const removeBtn = e.target.closest('.remove-meal-btn');

        if (!isAuthReady) {
            return UI.alertUser("Still connecting to the database. Please wait a moment.");
        }
        
        if (removeBtn) {
            // 1. Delete Meal Logic
            const firestoreId = removeBtn.getAttribute('data-firestore-id');
            const title = removeBtn.closest('.scheduled-meal-item')?.querySelector('.meal-title-text')?.textContent || 'This Meal';
            if (firestoreId) {
                deleteMealFromFirestore(firestoreId, title);
            }
        } else if (mealCell) {
            const mealSlot = mealCell.querySelector('.meal-slot');
            const existingMealId = mealSlot.getAttribute('data-meal-id');

            if (currentRecipeToAdd && !existingMealId) {
                // 2. Create Meal Logic
                const day = mealCell.getAttribute('data-day');
                const meal = mealCell.getAttribute('data-meal');
                
                const newMeal = {
                    id: currentRecipeToAdd.id, // Recipe ID
                    title: currentRecipeToAdd.title,
                    day: day,
                    meal: meal
                };
                
                saveMealToFirestore(newMeal); // Save to Firestore
                currentRecipeToAdd = null; // Reset global state

            } else if (existingMealId) {
                // Future: Open meal details modal for viewing/editing
                UI.alertUser("This slot already has a meal. Click the 'X' to remove it.");
            } else if (!currentRecipeToAdd) {
                // User clicked an empty slot without selecting a recipe first
                UI.alertUser("Please select a recipe first from the 'Recipes' view using the 'Add to Meal Plan' button.");
            }
        }
    });
}

async function initFirebase() {
    try {
        if (!firebaseConfig.projectId) {
            console.error("FIREBASE ERROR: Configuration is missing 'projectId'.");
            UI.renderUserInfo("DB Config Failed.");
            return; 
        }

        appId = configAppId;
        
        const app = initializeApp(firebaseConfig);
        db = getFirestore(app);
        auth = getAuth(app);
        
        setLogLevel('error');

        // Sign in anonymously
        await signInAnonymously(auth);

        // Set up Auth State Listener
        onAuthStateChanged(auth, (user) => {
            if (user) {
                userId = user.uid;
                isAuthReady = true;
                UI.renderUserInfo(userId);
                streamMeals();
                console.log("Firebase initialized and listening for meals. User ID:", userId);
            } else {
                userId = crypto.randomUUID();
                isAuthReady = true;
                UI.renderUserInfo("Failed to authenticate. Using temporary ID.");
            }
        });

    } catch (error) {
        console.error("Firebase Initialization Error:", error);
        UI.renderUserInfo("Initialization Failed.");
    }
}

function initialize() {
    setupEventListeners();
    lucide.createIcons();
    initFirebase();
    UI.switchView('dashboard');
    UI.loadInitialCategories();
}

window.addEventListener('load', initialize);

