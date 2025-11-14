



import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { Page, TripPlan, TripFormData, DailyPlan, ItineraryItem, Coordinates, ClimateAnalysis, TravelInfo, NearbyAttraction } from './types';
import { generateItinerary, analyzeClimateForTrip } from './services/geminiService';
import { ICONS } from './constants';
import config from './config';


declare global {
    interface Window {
        L: any;
        jspdf: any;
    }
}

// --- Helper Functions & UI Components ---

const exportTripToPDF = (tripPlan: TripPlan) => {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    
    const pageHeight = doc.internal.pageSize.height;
    const pageWidth = doc.internal.pageSize.width;
    const margin = 15;
    let y = 20;

    const checkPageBreak = (spaceNeeded: number) => {
        if (y + spaceNeeded > pageHeight - margin) {
            doc.addPage();
            y = margin;
        }
    };

    // Title Page
    doc.setFontSize(26);
    doc.setFont('helvetica', 'bold');
    doc.text(tripPlan.destination, pageWidth / 2, y, { align: 'center' });
    y += 15;

    doc.setFontSize(14);
    doc.setFont('helvetica', 'normal');
    doc.text('Your AI-Generated Itinerary by JourneyGenie', pageWidth / 2, y, { align: 'center' });
    y += 20;

    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('Trip Summary', margin, y);
    y += 10;

    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.text(`Total Days: ${tripPlan.totalDays}`, margin, y);
    y += 7;
    doc.text(`Estimated Budget: ${tripPlan.estimatedBudget}`, margin, y);
    y += 15;

    // Daily Plans
    tripPlan.dailyPlans.forEach(day => {
        checkPageBreak(30);
        doc.setFontSize(18);
        doc.setFont('helvetica', 'bold');
        doc.text(`Day ${day.day}: ${day.title}`, margin, y);
        y += 8;

        doc.setFontSize(12);
        doc.setFont('helvetica', 'italic');
        doc.text(`${day.location} - ${day.date}`, margin, y);
        y += 12;

        day.itinerary.forEach(item => {
            const descriptionLines = doc.splitTextToSize(item.description, pageWidth - (margin * 3));
            const spaceNeeded = 10 + (descriptionLines.length * 5);
            checkPageBreak(spaceNeeded);

            doc.setFontSize(12);
            doc.setFont('helvetica', 'bold');
            doc.text(`${item.time} - ${item.activity}`, margin + 5, y);
            y += 6;

            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');
            doc.text(`Location: ${item.location}`, margin + 5, y);
            y += 5;
            doc.text(descriptionLines, margin + 5, y);
            y += (descriptionLines.length * 5) + 4;
        });

        y += 5;
    });

    doc.save(`JourneyGenie-${tripPlan.destination.replace(/\s+/g, '-')}.pdf`);
};

const Footer: React.FC = () => (
    <footer className="w-full bg-white dark:bg-gray-800 shadow-inner mt-auto py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-gray-500 dark:text-gray-400">
            <p>&copy; {new Date().getFullYear()} UCEOU. All rights reserved.</p>
            <p className="mt-2 text-sm">
                Need help? Contact support at <a href="mailto:journeygenie055@gmail.com" className="text-indigo-600 dark:text-indigo-400 hover:underline">journeygenie055@gmail.com</a>
            </p>
        </div>
    </footer>
);

interface ClimateSuggestionModalProps {
    suggestion: ClimateAnalysis;
    onConfirm: () => void;
    onCancel: () => void;
    isLoading: boolean;
    isDurationSuggestion?: boolean;
}

const ButtonSpinner: React.FC = () => (
    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
);


const ClimateSuggestionModal: React.FC<ClimateSuggestionModalProps> = ({ suggestion, onConfirm, onCancel, isLoading, isDurationSuggestion }) => (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-[1000] modal-backdrop-transition">
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8 max-w-md w-full mx-4 text-center modal-content-transition">
            <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-4">{isDurationSuggestion ? 'Trip Duration Suggestion' : 'Climate Suggestion'} 💡</h2>
            <p className="text-lg text-gray-700 dark:text-gray-200 mb-4 bg-yellow-50 dark:bg-yellow-900/50 border-l-4 border-yellow-400 p-4 rounded-r-lg">
                {suggestion.analysis}
            </p>
            {suggestion.suggestedStartDate && suggestion.suggestedEndDate && (
                <div className="mb-6">
                    <p className="font-semibold text-gray-800 dark:text-gray-100">We suggest traveling from:</p>
                    <p className="text-indigo-600 dark:text-indigo-400 font-bold text-lg">
                        {new Date(suggestion.suggestedStartDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                        {' to '}
                        {new Date(suggestion.suggestedEndDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                    </p>
                </div>
            )}
            <div className="flex justify-center space-x-4">
                 {isDurationSuggestion ? (
                    <button
                        onClick={onCancel}
                        disabled={isLoading}
                        className="px-6 py-3 rounded-lg text-gray-700 bg-gray-200 hover:bg-gray-300 dark:bg-gray-600 dark:text-gray-100 dark:hover:bg-gray-500 font-semibold transition-colors flex items-center justify-center disabled:opacity-50"
                    >
                        Go Back & Edit
                    </button>
                ) : (
                    <button
                        onClick={onCancel}
                        disabled={isLoading}
                        className="px-6 py-3 rounded-lg text-gray-700 bg-gray-200 hover:bg-gray-300 dark:bg-gray-600 dark:text-gray-100 dark:hover:bg-gray-500 font-semibold transition-colors flex items-center justify-center disabled:opacity-50"
                    >
                        {isLoading && <ButtonSpinner />}
                        Continue Anyway
                    </button>
                )}
                <button
                    onClick={onConfirm}
                    disabled={isLoading}
                    className="px-6 py-3 rounded-lg text-white bg-indigo-500 hover:bg-indigo-600 font-semibold transition-colors flex items-center justify-center disabled:opacity-50"
                >
                     {isLoading && <ButtonSpinner />}
                    {isDurationSuggestion ? 'Accept & Create Trip' : 'Use Suggested Dates'}
                </button>
            </div>
        </div>
    </div>
);

// --- Page Components ---

interface PageProps {
    navigateTo: (page: Page) => void;
}

interface NavbarProps extends PageProps {
    theme: 'light' | 'dark';
    toggleTheme: () => void;
    isTripGenerated: boolean;
}

const Navbar: React.FC<NavbarProps> = ({ navigateTo, theme, toggleTheme, isTripGenerated }) => (
    <nav className="fixed top-0 w-full bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm shadow-md z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
                <button onClick={() => navigateTo('welcome')} className="flex items-center space-x-2">
                    <span className="text-2xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">✈️ JourneyGenie</span>
                </button>
                <div className="flex items-center space-x-4">
                    <div className="hidden md:flex items-baseline space-x-4">
                        <button onClick={() => navigateTo('welcome')} className="text-gray-700 dark:text-gray-300 hover:text-indigo-600 dark:hover:text-indigo-400 px-3 py-2 rounded-md text-sm font-medium transition-colors">Home</button>
                        <button onClick={() => navigateTo('setup')} className="text-gray-700 dark:text-gray-300 hover:text-indigo-600 dark:hover:text-indigo-400 px-3 py-2 rounded-md text-sm font-medium transition-colors">Plan Trip</button>
                        <button 
                            onClick={() => navigateTo('visualization')}
                            disabled={!isTripGenerated}
                            className="text-gray-700 dark:text-gray-300 hover:text-indigo-600 dark:hover:text-indigo-400 px-3 py-2 rounded-md text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            title={!isTripGenerated ? "Plan a trip first to see your itinerary" : ""}
                        >
                            My Itinerary
                        </button>
                        <button onClick={() => navigateTo('about')} className="text-gray-700 dark:text-gray-300 hover:text-indigo-600 dark:hover:text-indigo-400 px-3 py-2 rounded-md text-sm font-medium transition-colors">About</button>
                    </div>
                    <button
                        onClick={toggleTheme}
                        className="p-2 rounded-full text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 focus:outline-none"
                        aria-label="Toggle theme"
                    >
                        {theme === 'light' ? ICONS.moon : ICONS.sun}
                    </button>
                </div>
            </div>
        </div>
    </nav>
);

const WelcomePage: React.FC<PageProps> = ({ navigateTo }) => (
    <div className="genie-background min-h-screen flex items-center justify-center relative overflow-hidden">
        <div className="absolute inset-0">
            <div className="sparkle" style={{ top: '20%', left: '10%', animationDelay: '0s' }}></div>
            <div className="sparkle" style={{ top: '50%', left: '90%', animationDelay: '0.5s' }}></div>
            <div className="sparkle" style={{ top: '80%', left: '25%', animationDelay: '1s' }}></div>
            <div className="sparkle" style={{ top: '10%', left: '70%', animationDelay: '1.5s' }}></div>
            <div className="sparkle" style={{ top: '60%', left: '40%', animationDelay: '2s' }}></div>
            <div className="sparkle" style={{ top: '35%', left: '80%', animationDelay: '2.5s' }}></div>
        </div>
        
        <div className="text-center text-white z-10 max-w-4xl mx-auto px-4">
            <h1 className="text-5xl md:text-7xl font-extrabold mb-6 animate-fade-in-down">Your Journey, Reimagined</h1>
            <p className="text-lg md:text-xl mb-8 opacity-90 animate-fade-in-up" style={{ animationDelay: '0.3s' }}>
                Craft unforgettable travel experiences with AI-powered planning, interactive maps, and personalized itineraries.
            </p>
            <div className="animate-fade-in-up" style={{ animationDelay: '0.6s' }}>
                <button onClick={() => navigateTo('setup')} className="bg-white text-indigo-600 px-8 py-4 rounded-full text-lg font-semibold hover:bg-yellow-100 transition-all duration-300 transform hover:scale-105 shadow-lg genie-button">
                    Start Planning Your Adventure
                </button>
            </div>
        </div>
    </div>
);

interface SetupPageProps extends PageProps {
    onGeneratePlan: (formData: TripFormData) => void;
    initialData?: TripFormData | null;
    isLoading: boolean;
}

const SetupPage: React.FC<SetupPageProps> = ({ navigateTo, onGeneratePlan, initialData, isLoading }) => {
    const [formData, setFormData] = useState<Omit<TripFormData, 'destinations' | 'mustInclude' | 'dontInclude'>>({
        startCity: '', startDate: '', endDate: '', budget: '', travelStyle: ''
    });
    const [destinations, setDestinations] = useState<string[]>(['']);
    const [mustInclude, setMustInclude] = useState('');
    const [dontInclude, setDontInclude] = useState('');
    const [errors, setErrors] = useState<{ [key: string]: string }>({});

    // --- Autocomplete State ---
    const [startCitySuggestions, setStartCitySuggestions] = useState<string[]>([]);
    const [destinationSuggestions, setDestinationSuggestions] = useState<{ [key: number]: string[] }>({});
    const [activeSuggestionBox, setActiveSuggestionBox] = useState<'startCity' | number | null>(null);
    const debounceTimeoutRef = useRef<number | null>(null);
    const ORS_API_KEY = useMemo(() => config.openRouteServiceApiKey, []);

    useEffect(() => {
        if (initialData) {
            const { destinations: initialDestinations, mustInclude: initialMust, dontInclude: initialDont, ...rest } = initialData;
            setFormData(rest);
            setDestinations(initialDestinations);
            setMustInclude(initialMust || '');
            setDontInclude(initialDont || '');
        }
    }, [initialData]);

    // --- Autocomplete Logic ---
    const fetchSuggestions = useCallback(async (query: string) => {
        if (query.length < 3 || !ORS_API_KEY) {
            return [];
        }
        try {
            const response = await fetch(`/api/ors/geocode/autocomplete?api_key=${ORS_API_KEY}&text=${encodeURIComponent(query)}`);
            if (!response.ok) return [];
            const data = await response.json();
            return data.features.map((feature: any) => feature.properties.label);
        } catch (error) {
            console.error("Error fetching suggestions:", error);
            return [];
        }
    }, [ORS_API_KEY]);

    const handleDebouncedSearch = useCallback((query: string, type: 'startCity' | 'destination', index?: number) => {
        if (debounceTimeoutRef.current) {
            clearTimeout(debounceTimeoutRef.current);
        }
        debounceTimeoutRef.current = window.setTimeout(async () => {
            if (query.trim() !== '') {
                const suggestions = await fetchSuggestions(query);
                if (type === 'startCity') {
                    setStartCitySuggestions(suggestions);
                } else if (index !== undefined) {
                    setDestinationSuggestions(prev => ({ ...prev, [index]: suggestions }));
                }
            } else {
                if (type === 'startCity') {
                    setStartCitySuggestions([]);
                } else if (index !== undefined) {
                    setDestinationSuggestions(prev => ({ ...prev, [index]: [] }));
                }
            }
        }, 300);
    }, [fetchSuggestions]);

    const handleSelectStartCity = (suggestion: string) => {
        setFormData(prev => ({ ...prev, startCity: suggestion }));
        setStartCitySuggestions([]);
        setActiveSuggestionBox(null);
    };

    const handleSelectDestination = (index: number, suggestion: string) => {
        const newDestinations = [...destinations];
        newDestinations[index] = suggestion;
        setDestinations(newDestinations);
        setDestinationSuggestions(prev => ({ ...prev, [index]: [] }));
        setActiveSuggestionBox(null);
    };

    const handleStartCityChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { value } = e.target;
        setFormData(prev => ({ ...prev, startCity: value }));
        clearError('startCity');
        handleDebouncedSearch(value, 'startCity');
    };

    // --- Form Navigation & Input Handling ---
    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        if (e.key === 'Enter' && e.target instanceof HTMLElement) {
            const targetTagName = e.target.tagName.toLowerCase();
            // For textareas, only move focus if Shift is NOT pressed, allowing Shift+Enter for new lines.
            if (targetTagName === 'textarea' && e.shiftKey) {
                return; 
            }
            e.preventDefault();

            const form = e.currentTarget.form;
            if (!form) return;
            
            // Query for focusable elements that are visible
            const focusable = Array.from(
                form.querySelectorAll('input, select, textarea, button[type="submit"]')
            ).filter(
                el => !(el as HTMLElement).hasAttribute('disabled') && (el as HTMLElement).offsetParent !== null
            ) as HTMLElement[];

            const index = focusable.indexOf(e.target as HTMLElement);

            if (index > -1 && (index + 1) < focusable.length) {
                const nextElement = focusable[index + 1];
                nextElement.focus();
            }
        }
    };
    
    const clearError = (fieldName: string) => {
        if (errors[fieldName]) {
            setErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors[fieldName];
                return newErrors;
            });
        }
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { id, value } = e.target;
        if (id === 'mustInclude') {
            setMustInclude(value);
        } else if (id === 'dontInclude') {
            setDontInclude(value);
        } else {
            setFormData(prev => ({ ...prev, [id]: value }));
        }
        
        clearError(id);
        if (id === 'startDate' && value) {
            setFormData(prev => ({...prev, endDate: ''}));
            clearError('endDate');
        }
    };
    
    const handleTravelStyleChange = (style: string) => {
        setFormData(prev => ({ ...prev, travelStyle: style }));
        clearError('travelStyle');
    };

    const handleDestinationChange = (index: number, value: string) => {
        const newDestinations = [...destinations];
        newDestinations[index] = value;
        setDestinations(newDestinations);
        clearError('destinations');
        handleDebouncedSearch(value, 'destination', index);
    };

    const addDestination = () => {
        setDestinations([...destinations, '']);
    };

    const removeDestination = (index: number) => {
        if (destinations.length > 1) {
            setDestinations(destinations.filter((_, i) => i !== index));
        }
    };
    
    const validateForm = () => {
        const newErrors: { [key: string]: string } = {};
        if (!formData.startCity.trim()) newErrors.startCity = "Please enter a starting city.";
        if (destinations.every(d => d.trim() === '')) newErrors.destinations = "Please enter at least one destination.";
        if (!formData.startDate) newErrors.startDate = "Please select a start date.";
        if (!formData.budget) newErrors.budget = "Please select a budget.";
        if (!formData.travelStyle) newErrors.travelStyle = "Please select a travel style.";
        return newErrors;
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const formErrors = validateForm();
        if (Object.keys(formErrors).length > 0) {
            setErrors(formErrors);
            return;
        }
        setErrors({});
        onGeneratePlan({ 
            ...formData, 
            destinations: destinations.filter(d => d.trim() !== ''),
            mustInclude,
            dontInclude,
        });
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-gray-900 dark:to-purple-900/50 pt-24 pb-12">
            <div className="max-w-4xl mx-auto px-4">
                <div className="text-center mb-12">
                    <h2 className="text-4xl font-bold text-gray-800 dark:text-gray-100 mb-4">{initialData ? 'Edit Your Trip' : 'Plan Your Perfect Trip'}</h2>
                    <p className="text-xl text-gray-600 dark:text-gray-300">{initialData ? 'Refine the details for your adventure.' : 'Tell us your dream, and we\'ll craft the journey.'}</p>
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8">
                    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
                        <div>
                            <label className="block text-lg font-semibold text-gray-700 dark:text-gray-200 mb-3">Where is your journey starting from?</label>
                             <div className="relative">
                                <input 
                                    type="text" 
                                    id="startCity" 
                                    placeholder="e.g., Mumbai, India" 
                                    value={formData.startCity} 
                                    onChange={handleStartCityChange} 
                                    onKeyDown={handleKeyDown}
                                    onFocus={() => setActiveSuggestionBox('startCity')}
                                    onBlur={() => setTimeout(() => setActiveSuggestionBox(null), 200)}
                                    className={`w-full px-4 py-3 border-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:border-indigo-500 focus:outline-none transition-colors text-lg ${errors.startCity ? 'border-red-500' : 'border-gray-200 dark:border-gray-600'}`} 
                                    autoComplete="off"
                                />
                                {activeSuggestionBox === 'startCity' && startCitySuggestions.length > 0 && (
                                    <ul className="absolute z-20 w-full bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-md mt-1 shadow-lg max-h-60 overflow-y-auto">
                                        {startCitySuggestions.map((suggestion, i) => (
                                            <li 
                                                key={i} 
                                                onMouseDown={() => handleSelectStartCity(suggestion)} 
                                                className="px-4 py-2 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200"
                                            >
                                                {suggestion}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                            {errors.startCity && <p className="text-red-500 text-sm mt-1">{errors.startCity}</p>}
                        </div>
                        
                        <div>
                            <div className="flex justify-between items-center mb-3">
                                <label className="text-lg font-semibold text-gray-700 dark:text-gray-200">Destinations</label>
                            </div>
                            <div id="destinationsContainer" className="space-y-3">
                                {destinations.map((destination, index) => (
                                    <div key={index} className="flex items-center space-x-3">
                                        <div className="relative flex-1">
                                            <input 
                                                type="text" 
                                                placeholder={`Destination ${index + 1}`} 
                                                value={destination} 
                                                onChange={(e) => handleDestinationChange(index, e.target.value)} 
                                                onKeyDown={handleKeyDown}
                                                onFocus={() => setActiveSuggestionBox(index)}
                                                onBlur={() => setTimeout(() => setActiveSuggestionBox(null), 200)}
                                                className={`w-full px-4 py-3 border-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:border-indigo-500 focus:outline-none transition-colors ${errors.destinations ? 'border-red-500' : 'border-gray-200 dark:border-gray-600'}`} 
                                                autoComplete="off"
                                            />
                                            {activeSuggestionBox === index && destinationSuggestions[index] && destinationSuggestions[index].length > 0 && (
                                                <ul className="absolute z-20 w-full bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-md mt-1 shadow-lg max-h-60 overflow-y-auto">
                                                    {destinationSuggestions[index].map((suggestion, i) => (
                                                        <li 
                                                            key={i} 
                                                            onMouseDown={() => handleSelectDestination(index, suggestion)} 
                                                            className="px-4 py-2 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200"
                                                        >
                                                            {suggestion}
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                        </div>
                                        {destinations.length > 1 && <button type="button" onClick={() => removeDestination(index)} className="bg-red-100 text-red-600 dark:bg-red-900/50 dark:text-red-300 px-3 py-3 rounded-lg hover:bg-red-200 dark:hover:bg-red-900 transition-colors">✕</button>}
                                    </div>
                                ))}
                            </div>
                            {errors.destinations && <p className="text-red-500 text-sm mt-1">{errors.destinations}</p>}
                            <button type="button" onClick={addDestination} className="mt-3 text-indigo-600 dark:text-indigo-400 font-semibold hover:text-indigo-800 dark:hover:text-indigo-300">+ Add another destination</button>
                        </div>

                        <div className="grid md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-lg font-semibold text-gray-700 dark:text-gray-200 mb-3">Start Date</label>
                                <input type="date" id="startDate" min={new Date().toISOString().split('T')[0]} value={formData.startDate} onChange={handleInputChange} onKeyDown={handleKeyDown} className={`w-full px-4 py-3 border-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:border-indigo-500 focus:outline-none transition-colors ${errors.startDate ? 'border-red-500' : 'border-gray-200 dark:border-gray-600'}`} />
                                {errors.startDate && <p className="text-red-500 text-sm mt-1">{errors.startDate}</p>}
                            </div>
                            <div>
                                <label className="block text-lg font-semibold text-gray-700 dark:text-gray-200 mb-3">End Date <span className="text-sm font-normal text-gray-500">(Optional)</span></label>
                                <input type="date" id="endDate" min={formData.startDate || new Date().toISOString().split('T')[0]} value={formData.endDate} onChange={handleInputChange} onKeyDown={handleKeyDown} className={`w-full px-4 py-3 border-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:border-indigo-500 focus:outline-none transition-colors ${errors.endDate ? 'border-red-500' : 'border-gray-200 dark:border-gray-600'}`} />
                                {errors.endDate && <p className="text-red-500 text-sm mt-1">{errors.endDate}</p>}
                            </div>
                        </div>
                        <div>
                            <label className="block text-lg font-semibold text-gray-700 dark:text-gray-200 mb-3">Budget (in Rupees)</label>
                            <select id="budget" value={formData.budget} onChange={handleInputChange} onKeyDown={handleKeyDown} className={`w-full px-4 py-3 border-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:border-indigo-500 focus:outline-none transition-colors text-lg ${errors.budget ? 'border-red-500' : 'border-gray-200 dark:border-gray-600'}`}>
                                <option value="">Select your budget</option>
                                <option value="budget">Budget-Friendly (₹)</option>
                                <option value="moderate">Moderate (₹₹)</option>
                                <option value="luxury">Luxury (₹₹₹)</option>
                            </select>
                            {errors.budget && <p className="text-red-500 text-sm mt-1">{errors.budget}</p>}
                        </div>
                        <div>
                            <label className="block text-lg font-semibold text-gray-700 dark:text-gray-200 mb-3">Travel Style</label>
                            <div className={`grid grid-cols-2 md:grid-cols-4 gap-3 p-2 rounded-lg ${errors.travelStyle ? 'border-2 border-red-500' : ''}`}>
                                {Object.entries(ICONS).filter(([key]) => ['adventure', 'culture', 'relaxation', 'foodie'].includes(key)).map(([style, icon]) => (
                                    <div key={style} onClick={() => handleTravelStyleChange(style)} className={`flex flex-col items-center p-4 border-2 rounded-lg cursor-pointer transition-all duration-300 ${formData.travelStyle === style ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/50 dark:border-indigo-400' : 'border-gray-200 dark:border-gray-700 hover:border-indigo-400 dark:hover:border-indigo-500 hover:shadow-md hover:-translate-y-1'}`}>
                                        {icon}
                                        <span className="text-sm font-medium capitalize text-gray-800 dark:text-gray-200">{style}</span>
                                    </div>
                                ))}
                            </div>
                             {errors.travelStyle && <p className="text-red-500 text-sm mt-1">{errors.travelStyle}</p>}
                        </div>

                        <div className="space-y-6 pt-4 border-t border-gray-200 dark:border-gray-700">
                             <div>
                                <label className="block text-lg font-semibold text-gray-700 dark:text-gray-200 mb-3">Must-Include Places <span className="text-sm font-normal text-gray-500">(Optional)</span></label>
                                <textarea id="mustInclude" placeholder="e.g., Eiffel Tower, Colosseum" value={mustInclude} onChange={handleInputChange} onKeyDown={handleKeyDown} rows={2} className="w-full px-4 py-3 border-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:border-indigo-500 focus:outline-none transition-colors text-lg border-gray-200 dark:border-gray-600"></textarea>
                            </div>
                             <div>
                                <label className="block text-lg font-semibold text-gray-700 dark:text-gray-200 mb-3">Places to Avoid <span className="text-sm font-normal text-gray-500">(Optional)</span></label>
                                <textarea id="dontInclude" placeholder="e.g., Crowded markets, tourist traps" value={dontInclude} onChange={handleInputChange} onKeyDown={handleKeyDown} rows={2} className="w-full px-4 py-3 border-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:border-indigo-500 focus:outline-none transition-colors text-lg border-gray-200 dark:border-gray-600"></textarea>
                            </div>
                        </div>
                        
                        <button type="submit" disabled={isLoading} className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 text-white py-4 rounded-lg text-lg font-semibold hover:from-indigo-600 hover:to-purple-700 transition-all duration-300 transform hover:scale-105 shadow-lg genie-button flex items-center justify-center disabled:opacity-70 disabled:cursor-not-allowed">
                             <span className={isLoading ? 'ml-3' : ''}>
                                {isLoading 
                                    ? (initialData ? 'Updating itinerary...' : 'Creating your adventure...')
                                    : (initialData ? 'Update My Itinerary ✏️' : 'Create My Itinerary ✨')
                                }
                            </span>
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};

interface VisualizationPageProps extends PageProps {
    tripPlan: TripPlan;
    onSelectDay: (day: DailyPlan) => void;
    onEditTrip: () => void;
}

const VisualizationPage: React.FC<VisualizationPageProps> = ({ tripPlan, onSelectDay, onEditTrip }) => {
    const [isExporting, setIsExporting] = useState(false);
    const canEdit = !!tripPlan.formData;

    const handleExport = () => {
        setIsExporting(true);
        setTimeout(() => {
            try {
                exportTripToPDF(tripPlan);
            } catch (error) {
                console.error("Failed to export PDF:", error);
                alert("Sorry, there was an error creating the PDF.");
            } finally {
                setIsExporting(false);
            }
        }, 50);
    };

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900 pt-24 pb-12">
            <div className="max-w-6xl mx-auto px-4">
                <div className="text-center mb-8">
                    <h2 className="text-4xl font-bold text-gray-800 dark:text-gray-100 mb-4">{tripPlan.destination}</h2>
                    <p className="text-xl text-gray-600 dark:text-gray-300">An interactive overview of your adventure.</p>
                </div>
                <div className="grid lg:grid-cols-2 gap-8">
                    <div className="lg:col-span-1">
                        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 sticky top-24">
                            <h3 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-6">Trip Timeline</h3>
                            <div className="relative">
                                <div className="absolute left-4 top-2 bottom-2 w-0.5 bg-gray-200 dark:bg-gray-700"></div>
                                {tripPlan.dailyPlans.map((day, index) => (
                                    <div key={index} onClick={() => onSelectDay(day)} className="relative pl-10 py-2 cursor-pointer group rounded-md transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/50">
                                        <div className="absolute left-1.5 top-3.5 w-5 h-5 bg-white dark:bg-gray-800 border-4 border-indigo-500 rounded-full transition-all group-hover:scale-125 group-hover:border-purple-500"></div>
                                        <h4 className="font-bold text-gray-800 dark:text-gray-100 group-hover:text-purple-600 dark:group-hover:text-purple-400">Day {day.day}: <span className="font-medium">{day.location}</span></h4>
                                        <p className="text-sm text-gray-600 dark:text-gray-300">{day.title} <span className="text-xs text-gray-500 dark:text-gray-400">({new Date(day.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})</span></p>
                                        <p className="text-sm text-indigo-600 dark:text-indigo-400 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">View details →</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                    <div className="lg:col-span-1">
                        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 sticky top-24">
                            <h3 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-4">Trip Summary</h3>
                            <div className="grid grid-cols-1 gap-4">
                                <div className="text-center p-4 bg-indigo-50 dark:bg-indigo-900/50 rounded-lg"><div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">{tripPlan.totalDays}</div><div className="text-sm text-gray-600 dark:text-gray-300">Days</div></div>
                                <div className="text-center p-4 bg-green-50 dark:bg-green-900/50 rounded-lg"><div className="text-2xl font-bold text-green-600 dark:text-green-400">{tripPlan.dailyPlans.flatMap(d => d.itinerary).length}</div><div className="text-sm text-gray-600 dark:text-gray-300">Activities</div></div>
                                <div className="text-center p-4 bg-purple-50 dark:bg-purple-900/50 rounded-lg"><div className="text-2xl font-bold text-purple-600 dark:text-purple-400">{tripPlan.estimatedBudget}</div><div className="text-sm text-gray-600 dark:text-gray-300">Budget</div></div>
                            </div>
                             <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-700 flex flex-col gap-4">
                                 <button
                                    onClick={onEditTrip}
                                    disabled={!canEdit}
                                    className="w-full flex items-center justify-center px-4 py-3 rounded-lg text-white bg-gray-500 hover:bg-gray-600 font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                    title={!canEdit ? "This saved trip cannot be edited." : "Edit trip details"}
                                >
                                    {ICONS.edit}
                                    Edit Trip
                                </button>
                                <button
                                    onClick={handleExport}
                                    disabled={isExporting}
                                    className="w-full flex items-center justify-center px-4 py-3 rounded-lg text-white bg-green-600 hover:bg-green-700 font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {isExporting ? <ButtonSpinner /> : ICONS.pdf}
                                    {isExporting ? 'Generating...' : 'Export to PDF'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

interface DayDetailsPageProps extends PageProps {
    dayPlan: DailyPlan;
    destination: string;
    theme: 'light' | 'dark';
}

interface OpenRouteServiceMapProps {
    itineraryLocations: ItineraryItem[];
    nearbyLocations: NearbyAttraction[];
    theme: 'light' | 'dark';
}

const OpenRouteServiceMap: React.FC<OpenRouteServiceMapProps> = ({ itineraryLocations, nearbyLocations, theme }) => {
    const mapContainer = useRef<HTMLDivElement>(null);
    const mapInstance = useRef<any>(null);
    const tileLayerRef = useRef<any>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const OPENROUTESERVICE_API_KEY = useMemo(() => config.openRouteServiceApiKey, []);

    // Effect for handling theme changes on the tile layer
    useEffect(() => {
        if (!mapInstance.current) return;

        if (tileLayerRef.current) {
            mapInstance.current.removeLayer(tileLayerRef.current);
        }

        const tileUrl = theme === 'dark' 
            ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
            : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
        const attribution = theme === 'dark'
            ? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
            : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
        
        tileLayerRef.current = window.L.tileLayer(tileUrl, { attribution: attribution });
        mapInstance.current.addLayer(tileLayerRef.current);

    }, [theme]);

    // Effect for map initialization and plotting route/markers
    useEffect(() => {
        if (!mapContainer.current || !window.L) return;
        
        if (!mapInstance.current) {
            mapInstance.current = window.L.map(mapContainer.current, {
                scrollWheelZoom: true, // Prevent page scroll on map zoom
            }).setView([20, 0], 2);
        } else {
             mapInstance.current.eachLayer((layer: any) => {
                if (layer instanceof window.L.Marker || layer instanceof window.L.Polyline) {
                    mapInstance.current.removeLayer(layer);
                }
            });
        }
        
        if (!tileLayerRef.current) {
            const initialTileUrl = theme === 'dark' 
                ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
                : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
            const initialAttribution = theme === 'dark'
                ? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
                : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
            tileLayerRef.current = window.L.tileLayer(initialTileUrl, { attribution: initialAttribution }).addTo(mapInstance.current);
        }

        const allMarkers: any[] = [];

        itineraryLocations.forEach((location, index) => {
            const iconHtml = `<div class="map-marker itinerary-marker">${index + 1}</div>`;
            const itineraryIcon = window.L.divIcon({
                html: iconHtml,
                className: 'custom-marker-container',
                iconSize: [24, 24],
                iconAnchor: [12, 24],
                popupAnchor: [0, -24]
            });
            const marker = window.L.marker([location.coordinates.lat, location.coordinates.lng], { icon: itineraryIcon })
                .addTo(mapInstance.current)
                .bindPopup(`<b>${index + 1}. ${location.activity}</b><br>${location.location}`);
            allMarkers.push(marker);
        });

        nearbyLocations.forEach((location) => {
            const iconHtml = `<div class="map-marker attraction-marker">⭐</div>`;
            const attractionIcon = window.L.divIcon({
                html: iconHtml,
                className: 'custom-marker-container',
                iconSize: [24, 24],
                iconAnchor: [12, 24],
                popupAnchor: [0, -24]
            });
            const marker = window.L.marker([location.coordinates.lat, location.coordinates.lng], { icon: attractionIcon })
                .addTo(mapInstance.current)
                .bindPopup(`<b>${location.name}</b><br>⭐ ${location.rating}`);
            allMarkers.push(marker);
        });
        
        const fitMapToMarkers = () => {
            if (allMarkers.length > 0) {
                const group = window.L.featureGroup(allMarkers);
                mapInstance.current.fitBounds(group.getBounds().pad(0.2));
                setTimeout(() => {
                    mapInstance.current.invalidateSize();
                }, 100);
            } else {
                mapInstance.current.setView([20, 0], 2);
            }
        };

        const fetchRouteAndPlot = async () => {
            if (itineraryLocations.length < 2) {
                fitMapToMarkers();
                setIsLoading(false);
                return;
            }

            try {
                const coordinates = itineraryLocations.map(l => [l.coordinates.lng, l.coordinates.lat]);
                
                const response = await fetch('/api/ors/v2/directions/driving-car', {
                    method: 'POST',
                    headers: {
                        'Accept': 'application/json, application/geo+json, application/gpx+xml, img/png; charset=utf-8',
                        'Content-Type': 'application/json',
                        'Authorization': OPENROUTESERVICE_API_KEY
                    },
                    body: JSON.stringify({ coordinates })
                });

                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                
                const data = await response.json();
                const routeCoordinates = data.features[0].geometry.coordinates.map((coord: [number, number]) => [coord[1], coord[0]]);
                
                window.L.polyline(routeCoordinates, { color: theme === 'dark' ? '#818cf8' : '#6366f1', weight: 4, opacity: 0.8 }).addTo(mapInstance.current);
                fitMapToMarkers();

            } catch (err) {
                console.error("Failed to fetch route:", err);
                setError("Could not retrieve the route. Displaying locations as points instead.");
                fitMapToMarkers();
            } finally {
                setIsLoading(false);
            }
        };

        if (OPENROUTESERVICE_API_KEY) {
            setIsLoading(true);
            setError(null);
            fetchRouteAndPlot();
        } else {
            console.error("OpenRouteService API key not provided.");
            fitMapToMarkers();
            setIsLoading(false);
        }
        
    }, [itineraryLocations, nearbyLocations, theme, OPENROUTESERVICE_API_KEY]);

    return (
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6">
            <h3 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-4">Today's Route Map</h3>
            <div className="relative" style={{ height: '400px', borderRadius: '12px' }}>
                <div ref={mapContainer} style={{ height: '100%', width: '100%', borderRadius: '12px' }} className="bg-gray-200 dark:bg-gray-700" />
                {isLoading && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-200/50 dark:bg-gray-700/50 z-10" style={{ borderRadius: '12px' }}>
                        <div className="w-8 h-8 border-2 border-t-indigo-500 border-gray-200 rounded-full animate-spin"></div>
                        <p className="mt-4 text-gray-600 dark:text-gray-300">Loading map and route...</p>
                    </div>
                )}
                {error && (
                    <div className="absolute top-2 left-2 right-2 bg-red-100 border-l-4 border-red-500 text-red-700 p-4 rounded-r-lg z-10" role="alert">
                        <p className="font-bold">Routing Error</p>
                        <p>{error}</p>
                    </div>
                )}
            </div>
        </div>
    );
};

interface TravelInfoCardProps {
  travelInfo: TravelInfo;
}

const TravelInfoCard: React.FC<TravelInfoCardProps> = ({ travelInfo }) => {
    const iconMap: { [key in TravelInfo['mode']]: string } = {
        'Train': '🚆',
        'Bus': '🚌',
        'Flight': '✈️',
        'Car': '🚗'
    };
    const icon = iconMap[travelInfo.mode] || '➡️';

    return (
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6">
            <h3 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-4">Onward Journey</h3>
            <div className="flex items-center bg-indigo-50 dark:bg-indigo-900/50 p-4 rounded-lg">
                <span className="text-4xl mr-4">{icon}</span>
                <div>
                    <p className="font-bold text-lg text-indigo-800 dark:text-indigo-200">{travelInfo.mode} to next destination</p>
                    <p className="text-sm text-gray-600 dark:text-gray-400 font-semibold">{travelInfo.travelTime}</p>
                    <p className="text-sm text-gray-700 dark:text-gray-300 mt-1">{travelInfo.details}</p>
                </div>
            </div>
        </div>
    );
};

interface LocalEtiquetteCardProps {
    tips: string[];
}
const LocalEtiquetteCard: React.FC<LocalEtiquetteCardProps> = ({ tips }) => (
    <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6">
      <h3 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-4">Local Etiquette & Tips 🧐</h3>
      <ul className="space-y-3">
        {tips.map((tip, index) => (
          <li key={index} className="flex items-start p-3 bg-gray-50 dark:bg-gray-700/50 rounded-md">
            <span className="text-green-500 dark:text-green-400 font-bold mr-3 mt-1">✓</span>
            <p className="text-gray-700 dark:text-gray-300">{tip}</p>
          </li>
        ))}
      </ul>
    </div>
);


const DayDetailsPage: React.FC<DayDetailsPageProps> = ({ dayPlan, theme, navigateTo }) => (
     <div className="min-h-screen bg-gray-50 dark:bg-gray-900 pt-24 pb-12">
        <div className="max-w-4xl mx-auto px-4">
            <div className="mb-8">
                <button onClick={() => navigateTo('visualization')} className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 mb-4 flex items-center font-semibold">
                    {ICONS.backArrow} Back to Trip Overview
                </button>
                <p className="text-lg font-semibold text-purple-600 dark:text-purple-400 mb-1">{dayPlan.location}</p>
                <h2 className="text-4xl font-bold text-gray-800 dark:text-gray-100 mb-2">{`Day ${dayPlan.day}: ${dayPlan.title}`}</h2>
                <p className="text-xl text-gray-600 dark:text-gray-300">{dayPlan.date}</p>
            </div>
            <div className="space-y-8">
                {dayPlan.travelInfo && <TravelInfoCard travelInfo={dayPlan.travelInfo} />}

                {dayPlan.localEtiquette && dayPlan.localEtiquette.length > 0 && (
                    <LocalEtiquetteCard tips={dayPlan.localEtiquette} />
                )}

                <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6">
                    <h3 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-6">Today's Itinerary</h3>
                    <div className="space-y-4">
                        {dayPlan.itinerary.map((item, i) => (
                             <a 
                                key={i} 
                                href={`https://www.google.com/search?q=${encodeURIComponent(`${item.location}, ${dayPlan.location}`)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg hover:shadow-md hover:bg-white dark:hover:bg-gray-700 transition-all duration-200 group"
                            >
                                <div className="flex items-start space-x-4">
                                    <div className="bg-indigo-500 text-white px-3 py-1 rounded-full text-sm font-medium min-w-max mt-1 group-hover:bg-purple-500 transition-colors">{item.time}</div>
                                    <div className="flex-1">
                                        <h4 className="font-semibold text-gray-800 dark:text-gray-100 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">{item.activity}</h4>
                                        <p className="text-sm text-gray-600 dark:text-gray-300 font-medium">{item.location}</p>
                                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{item.description}</p>
                                    </div>
                                    <div className="text-gray-400 dark:text-gray-500 group-hover:text-indigo-500 dark:group-hover:text-indigo-400 transition-opacity opacity-0 group-hover:opacity-100">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                          <path fillRule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd" />
                                        </svg>
                                    </div>
                                </div>
                            </a>
                        ))}
                    </div>
                </div>
                
                <div className="sticky top-24 z-10">
                    <OpenRouteServiceMap 
                        itineraryLocations={dayPlan.itinerary} 
                        nearbyLocations={dayPlan.nearbyAttractions} 
                        theme={theme} 
                    />
                    <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 mt-8">
                        <h3 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-4">Nearby Attractions</h3>
                        <div className="grid gap-4">
                            {dayPlan.nearbyAttractions.map((attraction, i) => (
                                <div 
                                    key={i}
                                    className="p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg"
                                >
                                    <div className="flex justify-between items-start">
                                        <div className="flex-1 pr-4">
                                            <a
                                                href={`https://www.google.com/search?q=${encodeURIComponent(`${attraction.name}, ${dayPlan.location}`)}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="font-medium text-gray-800 dark:text-gray-200 hover:text-purple-600 dark:hover:text-purple-400 transition-colors hover:underline"
                                            >
                                                {attraction.name}
                                            </a>
                                            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{attraction.description}</p>
                                        </div>
                                        <div className="flex items-center space-x-2">
                                            <span className="text-sm font-bold text-yellow-500 bg-yellow-100 dark:bg-yellow-900/50 dark:text-yellow-400 px-2 py-1 rounded-full">
                                                ⭐ {attraction.rating}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
);

const AboutPage: React.FC<PageProps> = ({ navigateTo }) => (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 pt-24 pb-12">
        <div className="max-w-4xl mx-auto px-4">
            <div className="text-center mb-12">
                <h2 className="text-4xl font-bold text-gray-800 dark:text-gray-100 mb-4">About JourneyGenie AI</h2>
                <p className="text-xl text-gray-600 dark:text-gray-300">Your Personal AI-Powered Travel Planner</p>
            </div>
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8 space-y-6 text-lg text-gray-700 dark:text-gray-300 leading-relaxed">
                <p>
                    <strong>JourneyGenie</strong> is a revolutionary travel planning application designed to transform your dream vacation into a meticulously planned reality. We harness the power of Google's cutting-edge Gemini AI to create personalized, day-by-day itineraries that are tailored to your unique interests, budget, and travel style.
                </p>
                <p>
                    Our mission is to eliminate the stress and complexity of travel planning. Instead of spending hours researching destinations, booking hotels, and coordinating activities, you can simply tell JourneyGenie your desires, and our AI will do the heavy lifting. From adventure and cultural exploration to relaxation and culinary journeys, we craft a seamless experience just for you.
                </p>
                <div className="bg-indigo-50 dark:bg-indigo-900/50 border-l-4 border-indigo-500 p-4 rounded-r-lg">
                    <h3 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-2">How It Works</h3>
                    <p>
                        Our intelligent system takes your input—starting city, destinations, dates, budget, and travel style—and communicates with the Gemini AI. The AI analyzes your request to generate a comprehensive itinerary.
                    </p>
                </div>
                <p>
                    We believe that the journey begins the moment you start planning. With JourneyGenie, that beginning is inspiring, effortless, and filled with excitement for the adventure that lies ahead.
                </p>
                <div className="text-center pt-4">
                     <button onClick={() => navigateTo('setup')} className="bg-gradient-to-r from-indigo-500 to-purple-600 text-white px-6 py-3 rounded-lg text-lg font-semibold hover:from-indigo-600 hover:to-purple-700 transition-all duration-300 transform hover:scale-105 shadow-lg genie-button">
                        Plan Your First Trip
                    </button>
                </div>
            </div>
        </div>
    </div>
);

const loadingMessages = [
    "Charting magical routes...",
    "Consulting the globetrotters...",
    "Packing virtual bags...",
    "Summoning your adventure...",
    "Granting your travel wishes...",
];

const TravelLoader: React.FC = () => {
    const [message, setMessage] = useState(loadingMessages[0]);

    useEffect(() => {
        const intervalId = setInterval(() => {
            setMessage(prevMessage => {
                const currentIndex = loadingMessages.indexOf(prevMessage);
                const nextIndex = (currentIndex + 1) % loadingMessages.length;
                return loadingMessages[nextIndex];
            });
        }, 2500);

        return () => clearInterval(intervalId);
    }, []);

    return (
        <div className="travel-loader-overlay">
            <div className="travel-loader-content">
                <svg className="travel-loader-svg" viewBox="0 0 150 150">
                    <g className="suitcase-group">
                        {/* Suitcase Body */}
                        <path d="M30 50 h90 v60 h-90 z" fill="#818cf8" stroke="#4f46e5" strokeWidth="3" rx="8" />
                        {/* Suitcase Lid */}
                         <path d="M30 50 h90 v-5 a10 10 0 0 0 -10 -10 h-70 a10 10 0 0 0 -10 10 v5 z" fill="#a5b4fc" stroke="#4f46e5" strokeWidth="3"/>
                        {/* Handle */}
                        <path d="M65 35 h20 a5 5 0 0 0 5 -5 v-5 h-30 v5 a5 5 0 0 0 5 5 z" fill="none" stroke="#4f46e5" strokeWidth="3" />
                         {/* Latches */}
                        <rect x="50" y="52" width="10" height="5" fill="#c7d2fe" />
                        <rect x="90" y="52" width="10" height="5" fill="#c7d2fe" />
                    </g>
                     <g className="falling-icons">
                        <text x="50" y="0" className="falling-icon falling-icon-1">✈️</text>
                        <text x="90" y="0" className="falling-icon falling-icon-2">🗺️</text>
                        <text x="70" y="0" className="falling-icon falling-icon-3">🎟️</text>
                        <text x="30" y="0" className="falling-icon falling-icon-4">📸</text>
                    </g>
                </svg>
                <p className="loading-message">{message}</p>
            </div>
        </div>
    );
};


// --- Main App Component ---

const App: React.FC = () => {
    const [page, setPage] = useState<Page>('welcome');
    const [tripPlan, setTripPlan] = useState<TripPlan | null>(null);
    const [selectedDay, setSelectedDay] = useState<DailyPlan | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [climateSuggestion, setClimateSuggestion] = useState<ClimateAnalysis | null>(null);
    const [pendingFormData, setPendingFormData] = useState<TripFormData | null>(null);
    const [currentTripFormData, setCurrentTripFormData] = useState<TripFormData | null>(null);
    const [isSuggestionLoading, setIsSuggestionLoading] = useState<boolean>(false);
    const [theme, setTheme] = useState<'light' | 'dark'>('light');

    useEffect(() => {
        if (theme === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    }, [theme]);

    const toggleTheme = () => {
        setTheme(prevTheme => prevTheme === 'light' ? 'dark' : 'light');
    };
    
    const navigateTo = useCallback((newPage: Page) => {
       if (newPage === 'visualization' && !tripPlan) {
        setPage('setup');
        return;
      }
       if (newPage !== 'setup') {
        setCurrentTripFormData(null);
      }
      setPage(newPage);
      window.scrollTo(0, 0);
    }, [tripPlan]);
    
    const handleEditTrip = () => {
        // The currentTripFormData is already set from viewing the trip
        navigateTo('setup');
    };

    const proceedToGenerateItinerary = useCallback(async (formData: TripFormData) => {
        setIsLoading(true);
        setError(null);
        setClimateSuggestion(null);
        setCurrentTripFormData(formData); // Save form data for editing

        // This setTimeout ensures the browser has a moment to render the loading state
        // before starting the intensive, synchronous-like work of the API call.
        setTimeout(async () => {
            try {
                const plan = await generateItinerary(formData);
                plan.formData = formData; // Attach form data to the plan for future edits
                setTripPlan(plan);
                navigateTo('visualization');
            } catch (e) {
                const err = e as Error;
                setError(err.message || "An unknown error occurred.");
                navigateTo('setup');
            } finally {
                setIsLoading(false);
                setPendingFormData(null);
                setIsSuggestionLoading(false);
            }
        }, 50);
    }, [navigateTo]);

    const handlePlanGeneration = useCallback(async (formData: TripFormData) => {
        setIsLoading(true);
        setError(null);
        
        // This setTimeout ensures the browser has a moment to render the loading state
        // before starting the intensive, synchronous-like work of the API call.
        setTimeout(async () => {
            try {
                const climateAnalysis = await analyzeClimateForTrip(formData);
                if (climateAnalysis.isIdeal) {
                    await proceedToGenerateItinerary(formData);
                } else {
                    setPendingFormData(formData);
                    setClimateSuggestion(climateAnalysis);
                    setIsLoading(false);
                }
            } catch (e) {
                const err = e as Error;
                setError(err.message || "An unknown error occurred during climate check.");
                setIsLoading(false);
            }
        }, 50);
    }, [proceedToGenerateItinerary]);

    const handleConfirmSuggestion = useCallback(() => {
        if (pendingFormData && climateSuggestion?.suggestedStartDate && climateSuggestion?.suggestedEndDate) {
            setIsSuggestionLoading(true);
            const updatedFormData = {
                ...pendingFormData,
                startDate: climateSuggestion.suggestedStartDate,
                endDate: climateSuggestion.suggestedEndDate,
            };
            proceedToGenerateItinerary(updatedFormData);
        }
    }, [pendingFormData, climateSuggestion, proceedToGenerateItinerary]);

    const handleCancelSuggestion = useCallback(() => {
        if (pendingFormData) {
            // If the modal was for a duration suggestion, just close it.
            if (!pendingFormData.endDate) {
                setClimateSuggestion(null);
                setPendingFormData(null);
                return;
            }
            // Otherwise, it was a climate warning; proceed with original dates.
            setIsSuggestionLoading(true);
            proceedToGenerateItinerary(pendingFormData);
        }
    }, [pendingFormData, proceedToGenerateItinerary]);

    const handleSelectDay = useCallback((day: DailyPlan) => {
        setSelectedDay(day);
        navigateTo('dayDetails');
    }, [navigateTo]);

    const renderPage = () => {
        switch (page) {
            case 'welcome':
                return <WelcomePage navigateTo={navigateTo} />;
            case 'setup':
                return <SetupPage navigateTo={navigateTo} onGeneratePlan={handlePlanGeneration} initialData={currentTripFormData} isLoading={isLoading} />;
            case 'visualization':
                if (tripPlan) {
                    return <VisualizationPage tripPlan={tripPlan} onSelectDay={handleSelectDay} navigateTo={navigateTo} onEditTrip={handleEditTrip} />;
                }
                navigateTo('setup');
                return null;
            case 'dayDetails':
                if (selectedDay && tripPlan) {
                    return <DayDetailsPage dayPlan={selectedDay} destination={tripPlan.destination} navigateTo={navigateTo} theme={theme} />;
                }
                 navigateTo('setup');
                 return null;
            case 'about':
                return <AboutPage navigateTo={navigateTo} />;
            default:
                return <WelcomePage navigateTo={navigateTo} />;
        }
    };
    
    return (
        <div className="flex flex-col min-h-screen">
            {isLoading && <TravelLoader />}
            {climateSuggestion && (
                 <ClimateSuggestionModal 
                    suggestion={climateSuggestion}
                    onConfirm={handleConfirmSuggestion}
                    onCancel={handleCancelSuggestion}
                    isLoading={isSuggestionLoading}
                    isDurationSuggestion={!pendingFormData?.endDate}
                />
            )}
            <Navbar navigateTo={navigateTo} theme={theme} toggleTheme={toggleTheme} isTripGenerated={!!tripPlan} />
            <main className="flex-grow pt-16">
                {page === 'setup' && (
                    <div className="fixed top-16 w-full z-40 px-4">
                       {error && (
                            <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4" role="alert">
                                <p className="font-bold">Oops!</p>
                                <p>{error}</p>
                            </div>
                        )}
                    </div>
                )}
                <div key={page} className="page-transition">
                    {renderPage()}
                </div>
            </main>
            <Footer />
        </div>
    );
};

export default App;