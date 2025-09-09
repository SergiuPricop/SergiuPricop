import React, { useState, useEffect } from 'react';
import './App.css';
import axios from 'axios';
import { Calendar } from './components/ui/calendar';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from './components/ui/card';
import { Badge } from './components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { Separator } from './components/ui/separator';
import { toast } from 'sonner';
import { Toaster } from './components/ui/sonner';
import { MapPin, Plane, Calendar as CalendarIcon, Users, DollarSign, Star, Clock, Thermometer, Wind, Droplets } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function App() {
  const [formData, setFormData] = useState({
    budget: '',
    origin: '',
    passengers: 1,
    cabinClass: 'ECONOMY',
    tripType: 'ROUND_TRIP'
  });
  
  const [departureDate, setDepartureDate] = useState();
  const [returnDate, setReturnDate] = useState();
  const [isLoading, setIsLoading] = useState(false);
  const [tripSuggestion, setTripSuggestion] = useState(null);
  const [showCalendars, setShowCalendars] = useState({ departure: false, return: false });
  const [selectedFlight, setSelectedFlight] = useState(null);
  const [selectedHotel, setSelectedHotel] = useState(null);
  const [showBookingForm, setShowBookingForm] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [userLocation, setUserLocation] = useState(null);
  const [bookingConfirmation, setBookingConfirmation] = useState(null);
  const [showSummary, setShowSummary] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState({
    type: 'card',
    cardNumber: '',
    cardHolderName: '',
    expiryMonth: '',
    expiryYear: '',
    cvv: '',
    paypalEmail: '',
    bankAccount: ''
  });
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  // Auto-detect location on component mount
  useEffect(() => {
    const autoDetectLocation = async () => {
      // Only auto-detect if origin is empty and user hasn't interacted yet
      if (!formData.origin && navigator.geolocation) {
        setTimeout(() => {
          detectLocation();
        }, 1000); // Small delay to let the page load
      }
    };

    autoDetectLocation();
  }, []); // Run once on mount

  const handleInputChange = (name, value) => {
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleFindTrip = async () => {
    if (!formData.budget || !formData.origin) {
      toast.error('Please fill in budget and origin airport');
      return;
    }

    setIsLoading(true);
    try {
      const requestData = {
        budget: parseFloat(formData.budget),
        departure_date: departureDate ? departureDate.toISOString().split('T')[0] : null,
        return_date: returnDate ? returnDate.toISOString().split('T')[0] : null,
        origin: formData.origin.toUpperCase(),
        passengers: formData.passengers,
        cabin_class: formData.cabinClass,
        trip_type: formData.tripType
      };

      console.log('Sending request to:', `${API}/random-destination`);
      console.log('Request data:', requestData);
      
      const response = await axios.post(`${API}/random-destination`, requestData);
      console.log('Response received:', response.data);
      
      setTripSuggestion(response.data);
      toast.success('Perfect trip found for you!');
    } catch (error) {
      console.error('Error finding trip:', error);
      toast.error('Unable to find a trip. Please try again with different preferences.');
    } finally {
      setIsLoading(false);
    }
  };

  const formatPrice = (price, currency = 'GBP') => {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: currency === 'EUR' || currency === 'USD' ? 'GBP' : currency
    }).format(price * (currency === 'EUR' ? 0.85 : currency === 'USD' ? 0.79 : 1)); // Rough conversion rates
  };

  const formatDuration = (duration) => {
    if (!duration) return '';
    return duration.replace('PT', '').replace('H', 'h ').replace('M', 'm');
  };

  // Major airports database with coordinates
  const majorAirports = [
    // UK Airports
    { code: 'LHR', name: 'London Heathrow', lat: 51.4700, lon: -0.4543, city: 'London', country: 'UK' },
    { code: 'LGW', name: 'London Gatwick', lat: 51.1537, lon: -0.1821, city: 'London', country: 'UK' },
    { code: 'STN', name: 'London Stansted', lat: 51.8860, lon: 0.2389, city: 'London', country: 'UK' },
    { code: 'LTN', name: 'London Luton', lat: 51.8747, lon: -0.3683, city: 'London', country: 'UK' },
    { code: 'MAN', name: 'Manchester', lat: 53.3537, lon: -2.2750, city: 'Manchester', country: 'UK' },
    { code: 'EDI', name: 'Edinburgh', lat: 55.9500, lon: -3.3725, city: 'Edinburgh', country: 'UK' },
    { code: 'BHX', name: 'Birmingham', lat: 52.4539, lon: -1.7481, city: 'Birmingham', country: 'UK' },
    
    // European Airports
    { code: 'CDG', name: 'Paris Charles de Gaulle', lat: 49.0097, lon: 2.5479, city: 'Paris', country: 'France' },
    { code: 'AMS', name: 'Amsterdam Schiphol', lat: 52.3086, lon: 4.7639, city: 'Amsterdam', country: 'Netherlands' },
    { code: 'FRA', name: 'Frankfurt', lat: 50.0379, lon: 8.5622, city: 'Frankfurt', country: 'Germany' },
    { code: 'MAD', name: 'Madrid Barajas', lat: 40.4839, lon: -3.5680, city: 'Madrid', country: 'Spain' },
    { code: 'BCN', name: 'Barcelona El Prat', lat: 41.2974, lon: 2.0833, city: 'Barcelona', country: 'Spain' },
    { code: 'FCO', name: 'Rome Fiumicino', lat: 41.7999, lon: 12.2462, city: 'Rome', country: 'Italy' },
    
    // US Airports
    { code: 'JFK', name: 'New York JFK', lat: 40.6413, lon: -73.7781, city: 'New York', country: 'USA' },
    { code: 'LAX', name: 'Los Angeles', lat: 33.9425, lon: -118.4081, city: 'Los Angeles', country: 'USA' },
    { code: 'ORD', name: 'Chicago O\'Hare', lat: 41.9742, lon: -87.9073, city: 'Chicago', country: 'USA' },
    { code: 'MIA', name: 'Miami', lat: 25.7959, lon: -80.2870, city: 'Miami', country: 'USA' },
    
    // Other Major Airports
    { code: 'DXB', name: 'Dubai International', lat: 25.2532, lon: 55.3657, city: 'Dubai', country: 'UAE' },
    { code: 'SIN', name: 'Singapore Changi', lat: 1.3644, lon: 103.9915, city: 'Singapore', country: 'Singapore' },
    { code: 'NRT', name: 'Tokyo Narita', lat: 35.7720, lon: 140.3929, city: 'Tokyo', country: 'Japan' },
    { code: 'SYD', name: 'Sydney Kingsford Smith', lat: -33.9399, lon: 151.1753, city: 'Sydney', country: 'Australia' }
  ];

  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Earth's radius in kilometers
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  const findClosestAirport = (userLat, userLon) => {
    let closestAirport = majorAirports[0];
    let minDistance = calculateDistance(userLat, userLon, closestAirport.lat, closestAirport.lon);

    majorAirports.forEach(airport => {
      const distance = calculateDistance(userLat, userLon, airport.lat, airport.lon);
      if (distance < minDistance) {
        minDistance = distance;
        closestAirport = airport;
      }
    });

    return { ...closestAirport, distance: Math.round(minDistance) };
  };

  const detectLocation = async () => {
    setIsDetectingLocation(true);
    
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by this browser');
      setIsDetectingLocation(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          
          // Use backend API to find nearest airport
          const response = await axios.get(`${API}/nearest-airport?lat=${latitude}&lon=${longitude}`);
          const closestAirport = response.data;
          
          setUserLocation({ lat: latitude, lon: longitude, airport: closestAirport });
          handleInputChange('origin', closestAirport.code);
          
          toast.success(`Location detected! Closest airport: ${closestAirport.name} (${closestAirport.code}) - ${closestAirport.distance_km}km away`);
        } catch (error) {
          console.error('Error finding nearest airport:', error);
          // Fallback to client-side calculation
          const closestAirport = findClosestAirport(latitude, longitude);
          setUserLocation({ lat: latitude, lon: longitude, airport: closestAirport });
          handleInputChange('origin', closestAirport.code);
          toast.success(`Location detected! Closest airport: ${closestAirport.name} (${closestAirport.code}) - ${closestAirport.distance}km away`);
        }
        setIsDetectingLocation(false);
      },
      (error) => {
        console.error('Geolocation error:', error);
        let errorMessage = 'Unable to detect location. Please enter your airport manually.';
        
        switch(error.code) {
          case error.PERMISSION_DENIED:
            errorMessage = 'Location access denied. Please enter your airport code manually.';
            break;
          case error.POSITION_UNAVAILABLE:
            errorMessage = 'Location information unavailable. Please enter your airport code manually.';
            break;
          case error.TIMEOUT:
            errorMessage = 'Location request timed out. Please enter your airport code manually.';
            break;
        }
        
        toast.error(errorMessage);
        setIsDetectingLocation(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000 // 5 minutes
      }
    );
  };

  const handleBookTrip = async () => {
    if (!selectedFlight || !selectedHotel || !userEmail) {
      toast.error('Please select a flight, hotel, and provide your email');
      return;
    }

    // Validate payment method
    if (paymentMethod.type === 'card') {
      if (!paymentMethod.cardNumber || !paymentMethod.cardHolderName || !paymentMethod.cvv || !paymentMethod.expiryMonth || !paymentMethod.expiryYear) {
        toast.error('Please fill in all card details');
        return;
      }
    } else if (paymentMethod.type === 'paypal') {
      if (!paymentMethod.paypalEmail) {
        toast.error('Please provide PayPal email');
        return;
      }
    } else if (paymentMethod.type === 'bank_transfer') {
      if (!paymentMethod.bankAccount) {
        toast.error('Please provide bank account details');
        return;
      }
    }

    setIsProcessingPayment(true);

    try {
      // Calculate actual total cost
      const totalCost = selectedFlight.price + 
                       selectedHotel.price * tripSuggestion.days_available + 
                       (tripSuggestion.destination.average_cost_per_day * 0.79 * tripSuggestion.days_available);

      const bookingData = {
        destination_id: tripSuggestion.destination.id,
        selected_flight_id: selectedFlight.id,
        selected_hotel_id: selectedHotel.id,
        user_email: userEmail,
        total_amount: totalCost,
        payment_method: {
          type: paymentMethod.type,
          card_number: paymentMethod.cardNumber,
          card_holder_name: paymentMethod.cardHolderName,
          expiry_month: paymentMethod.expiryMonth ? parseInt(paymentMethod.expiryMonth) : null,
          expiry_year: paymentMethod.expiryYear ? parseInt(paymentMethod.expiryYear) : null,
          cvv: paymentMethod.cvv,
          paypal_email: paymentMethod.paypalEmail,
          bank_account: paymentMethod.bankAccount
        }
      };

      const response = await axios.post(`${API}/book-trip`, bookingData);
      
      // Set booking confirmation with all details
      setBookingConfirmation({
        ...response.data,
        destination: tripSuggestion.destination,
        selectedFlight: selectedFlight,
        selectedHotel: selectedHotel,
        totalCost: totalCost,
        days: tripSuggestion.days_available,
        weather: tripSuggestion.weather
      });
      
      setShowSummary(true);
      toast.success('Payment processed and trip booked successfully!');
      
    } catch (error) {
      console.error('Booking error:', error);
      const errorMessage = error.response?.data?.detail || 'Failed to process payment and booking. Please try again.';
      toast.error(errorMessage);
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handleNewSearch = () => {
    setTripSuggestion(null);
    setSelectedFlight(null);
    setSelectedHotel(null);
    setShowSummary(false);
    setBookingConfirmation(null);
    setUserEmail('');
    setPaymentMethod({
      type: 'card',
      cardNumber: '',
      cardHolderName: '',
      expiryMonth: '',
      expiryYear: '',
      cvv: '',
      paypalEmail: '',
      bankAccount: ''
    });
    setFormData({
      budget: '',
      origin: '',
      passengers: 1,
      cabinClass: 'ECONOMY',
      tripType: 'ROUND_TRIP'
    });
    setDepartureDate();
    setReturnDate();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-orange-50">
      <Toaster />
      
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-md border-b border-blue-100 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-orange-500 rounded-xl flex items-center justify-center">
                <Plane className="w-6 h-6 text-white" />
              </div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-orange-500 bg-clip-text text-transparent">
                LuckyTrip
              </h1>
            </div>
            <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
              Discover Amazing Destinations
            </Badge>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Hero Section */}
        <div className="text-center mb-12">
          <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
            Find Your Perfect
            <span className="bg-gradient-to-r from-blue-600 to-orange-500 bg-clip-text text-transparent"> Adventure</span>
          </h2>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            Tell us your budget in GBP and we'll automatically detect your nearest airport, then suggest amazing destinations with real-time flights, hotels, and weather information
          </p>
        </div>

        {/* Search Form */}
        <Card className="mb-8 shadow-xl bg-white/70 backdrop-blur-sm border-0">
          <CardHeader className="bg-gradient-to-r from-blue-600 to-orange-500 text-white rounded-t-lg">
            <CardTitle className="text-2xl flex items-center gap-2">
              <MapPin className="w-6 h-6" />
              Plan Your Dream Trip
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
              
              {/* Budget */}
              <div className="space-y-2">
                <Label htmlFor="budget" className="text-sm font-medium flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-green-600" />
                  Total Budget (GBP)
                </Label>
                <Input
                  id="budget"
                  type="number"
                  placeholder="e.g., 1500"
                  value={formData.budget}
                  onChange={(e) => handleInputChange('budget', e.target.value)}
                  className="border-blue-200 focus:border-blue-500"
                />
              </div>

              {/* Origin */}
              <div className="space-y-2">
                <Label htmlFor="origin" className="text-sm font-medium flex items-center gap-2">
                  <Plane className="w-4 h-4 text-blue-600" />
                  From (Airport Code)
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="origin"
                    placeholder="e.g., LHR, MAN, EDI"
                    value={formData.origin}
                    onChange={(e) => handleInputChange('origin', e.target.value)}
                    className="border-blue-200 focus:border-blue-500 flex-1"
                  />
                  <Button
                    type="button"
                    onClick={detectLocation}
                    disabled={isDetectingLocation}
                    variant="outline"
                    className="border-blue-200 hover:border-blue-500 px-3"
                  >
                    {isDetectingLocation ? (
                      <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <MapPin className="w-4 h-4" />
                    )}
                  </Button>
                </div>
                {userLocation && (
                  <div className="text-xs text-gray-500">
                    📍 Detected: {userLocation.airport.name} ({userLocation.airport.distance}km away)
                  </div>
                )}
              </div>

              {/* Passengers */}
              <div className="space-y-2">
                <Label htmlFor="passengers" className="text-sm font-medium flex items-center gap-2">
                  <Users className="w-4 h-4 text-purple-600" />
                  Passengers
                </Label>
                <Select value={formData.passengers.toString()} onValueChange={(value) => handleInputChange('passengers', parseInt(value))}>
                  <SelectTrigger className="border-blue-200 focus:border-blue-500">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1,2,3,4,5,6,7,8].map(num => (
                      <SelectItem key={num} value={num.toString()}>{num} {num === 1 ? 'Passenger' : 'Passengers'}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Departure Date */}
              <div className="space-y-2">
                <Label className="text-sm font-medium flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4 text-orange-600" />
                  Departure Date
                </Label>
                <div className="relative">
                  <Button
                    variant="outline"
                    className="w-full justify-start text-left font-normal border-blue-200 hover:border-blue-500"
                    onClick={() => setShowCalendars(prev => ({ ...prev, departure: !prev.departure }))}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {departureDate ? departureDate.toDateString() : "Select departure date"}
                  </Button>
                  {showCalendars.departure && (
                    <div className="absolute top-full left-0 z-50 mt-2 bg-white rounded-lg shadow-xl border p-3">
                      <Calendar
                        mode="single"
                        selected={departureDate}
                        onSelect={(date) => {
                          setDepartureDate(date);
                          setShowCalendars(prev => ({ ...prev, departure: false }));
                        }}
                        disabled={(date) => {
                          const today = new Date();
                          today.setHours(0, 0, 0, 0);
                          const checkDate = new Date(date);
                          checkDate.setHours(0, 0, 0, 0);
                          return checkDate < today;
                        }}
                        initialFocus
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Return Date */}
              <div className="space-y-2">
                <Label className="text-sm font-medium flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4 text-orange-600" />
                  Return Date (Optional)
                </Label>
                <div className="relative">
                  <Button
                    variant="outline"
                    className="w-full justify-start text-left font-normal border-blue-200 hover:border-blue-500"
                    onClick={() => setShowCalendars(prev => ({ ...prev, return: !prev.return }))}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {returnDate ? returnDate.toDateString() : "Select return date"}
                  </Button>
                  {showCalendars.return && (
                    <div className="absolute top-full left-0 z-50 mt-2 bg-white rounded-lg shadow-xl border p-3">
                      <Calendar
                        mode="single"
                        selected={returnDate}
                        onSelect={(date) => {
                          setReturnDate(date);
                          setShowCalendars(prev => ({ ...prev, return: false }));
                        }}
                        disabled={(date) => {
                          const minDate = departureDate || new Date();
                          const checkDate = new Date(date);
                          minDate.setHours(0, 0, 0, 0);
                          checkDate.setHours(0, 0, 0, 0);
                          return checkDate < minDate;
                        }}
                        initialFocus
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Cabin Class */}
              <div className="space-y-2">
                <Label className="text-sm font-medium flex items-center gap-2">
                  <Star className="w-4 h-4 text-yellow-600" />
                  Cabin Class
                </Label>
                <Select value={formData.cabinClass} onValueChange={(value) => handleInputChange('cabinClass', value)}>
                  <SelectTrigger className="border-blue-200 focus:border-blue-500">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ECONOMY">Economy</SelectItem>
                    <SelectItem value="PREMIUM_ECONOMY">Premium Economy</SelectItem>
                    <SelectItem value="BUSINESS">Business</SelectItem>
                    <SelectItem value="FIRST">First Class</SelectItem>
                  </SelectContent>
                </Select>
              </div>

            </div>

            <div className="flex gap-4">
              <Button 
                onClick={handleFindTrip}
                disabled={isLoading}
                className="flex-1 md:flex-none bg-gradient-to-r from-blue-600 to-orange-500 hover:from-blue-700 hover:to-orange-600 text-white font-semibold py-3 px-8 rounded-lg shadow-lg hover:shadow-xl transition-all duration-300"
              >
                {isLoading ? (
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    Finding Your Perfect Trip...
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <MapPin className="w-5 h-5" />
                    Find My Lucky Trip
                  </div>
                )}
              </Button>
              
              <Button 
                onClick={async () => {
                  try {
                    const response = await axios.get(`${API}/destinations`);
                    console.log('Destinations:', response.data);
                    toast.success(`Loaded ${response.data.length} destinations!`);
                  } catch (error) {
                    console.error('Error:', error);
                    toast.error('API connection failed');
                  }
                }}
                variant="outline"
                className="border-blue-200 hover:border-blue-500"
              >
                Test API
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Trip Suggestion Results */}
        {tripSuggestion && (
          <div className="space-y-6">
            
            {/* Destination Overview */}
            <Card className="shadow-xl bg-white/80 backdrop-blur-sm border-0 overflow-hidden">
              {/* Hero Image */}
              {tripSuggestion.destination.image_url && (
                <div className="relative h-64 overflow-hidden">
                  <img 
                    src={tripSuggestion.destination.image_url} 
                    alt={`${tripSuggestion.destination.city}, ${tripSuggestion.destination.country}`}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent"></div>
                  <div className="absolute bottom-4 left-6 text-white">
                    <h3 className="text-3xl font-bold mb-2">
                      {tripSuggestion.destination.city}, {tripSuggestion.destination.country}
                    </h3>
                    <p className="text-gray-100 text-lg">
                      {tripSuggestion.destination.description}
                    </p>
                  </div>
                  <div className="absolute bottom-4 right-6 text-white text-right">
                    <div className="text-2xl font-bold">
                      {formatPrice(tripSuggestion.estimated_total_cost, 'GBP')}
                    </div>
                    <div className="text-gray-200">Estimated Total</div>
                    {(() => {
                      const budgetUsed = (tripSuggestion.estimated_total_cost / parseFloat(formData.budget)) * 100;
                      const isWithinBudget = tripSuggestion.estimated_total_cost <= parseFloat(formData.budget);
                      return (
                        <div className={`text-xs mt-1 px-2 py-1 rounded ${isWithinBudget ? 'bg-green-500' : 'bg-red-500'}`}>
                          {isWithinBudget ? '✅ Within Budget' : '⚠️ Over Budget'}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}
              
              {/* Fallback header without image */}
              {!tripSuggestion.destination.image_url && (
                <div className="bg-gradient-to-r from-blue-600 to-orange-500 text-white p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-3xl font-bold mb-2">
                        {tripSuggestion.destination.city}, {tripSuggestion.destination.country}
                      </h3>
                      <p className="text-blue-100 text-lg">
                        {tripSuggestion.destination.description}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold">
                        {formatPrice(tripSuggestion.estimated_total_cost, 'GBP')}
                      </div>
                      <div className="text-blue-100">Estimated Total</div>
                      {(() => {
                        const budgetUsed = (tripSuggestion.estimated_total_cost / parseFloat(formData.budget)) * 100;
                        const isWithinBudget = tripSuggestion.estimated_total_cost <= parseFloat(formData.budget);
                        return (
                          <div className={`text-xs mt-1 px-2 py-1 rounded ${isWithinBudget ? 'bg-green-500' : 'bg-red-500'}`}>
                            {isWithinBudget ? '✅ Within Budget' : '⚠️ Over Budget'}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              )}
              
              <CardContent className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                      <MapPin className="w-5 h-5 text-blue-600" />
                      Popular Attractions
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {tripSuggestion.destination.popular_attractions.map((attraction, index) => (
                        <Badge key={index} variant="secondary" className="bg-blue-50 text-blue-700">
                          {attraction}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                      <CalendarIcon className="w-5 h-5 text-orange-600" />
                      Best Time to Visit
                    </h4>
                    <p className="text-gray-600">{tripSuggestion.destination.best_time_to_visit}</p>
                    <p className="text-sm text-gray-500 mt-2">
                      Average daily cost: {formatPrice(tripSuggestion.destination.average_cost_per_day)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Weather Information */}
            {tripSuggestion.weather && (
              <Card className="shadow-lg bg-gradient-to-r from-cyan-50 to-blue-50 border-cyan-200">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-cyan-800">
                    <Thermometer className="w-5 h-5" />
                    Current Weather
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-cyan-700">
                        {Math.round(tripSuggestion.weather.temperature)}°C
                      </div>
                      <div className="text-sm text-cyan-600">Temperature</div>
                    </div>
                    <div className="text-center">
                      <div className="text-lg font-semibold text-cyan-700">
                        {tripSuggestion.weather.description}
                      </div>
                      <div className="text-sm text-cyan-600">Conditions</div>
                    </div>
                    <div className="text-center flex flex-col items-center">
                      <div className="flex items-center gap-1">
                        <Droplets className="w-4 h-4 text-cyan-600" />
                        <span className="text-lg font-semibold text-cyan-700">
                          {tripSuggestion.weather.humidity}%
                        </span>
                      </div>
                      <div className="text-sm text-cyan-600">Humidity</div>
                    </div>
                    <div className="text-center flex flex-col items-center">
                      <div className="flex items-center gap-1">
                        <Wind className="w-4 h-4 text-cyan-600" />
                        <span className="text-lg font-semibold text-cyan-700">
                          {tripSuggestion.weather.wind_speed} km/h
                        </span>
                      </div>
                      <div className="text-sm text-cyan-600">Wind Speed</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Flights */}
            {tripSuggestion.flights && tripSuggestion.flights.length > 0 && (
              <Card className="shadow-lg">
                <CardHeader className="bg-gradient-to-r from-green-500 to-teal-500 text-white">
                  <CardTitle className="flex items-center gap-2">
                    <Plane className="w-5 h-5" />
                    Choose Your Flight
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-4">
                    {tripSuggestion.flights.map((flight, index) => (
                      <div 
                        key={flight.id} 
                        className={`border rounded-lg p-4 cursor-pointer transition-all duration-200 ${
                          selectedFlight?.id === flight.id 
                            ? 'border-green-500 bg-green-50 shadow-md' 
                            : 'border-gray-200 hover:border-green-300 hover:shadow-sm'
                        }`}
                        onClick={() => setSelectedFlight(flight)}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <div className="flex items-center">
                              <input
                                type="radio"
                                checked={selectedFlight?.id === flight.id}
                                onChange={() => setSelectedFlight(flight)}
                                className="w-4 h-4 text-green-600 mr-3"
                              />
                            </div>
                            
                            <div className="text-center">
                              <div className="font-semibold text-gray-900">
                                {new Date(flight.departure_time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                              </div>
                              <div className="text-sm text-gray-500">{flight.origin}</div>
                            </div>
                            
                            <div className="flex items-center gap-2 text-gray-400">
                              <div className="w-4 h-px bg-gray-300"></div>
                              <Plane className="w-4 h-4" />
                              <div className="w-4 h-px bg-gray-300"></div>
                            </div>
                            
                            <div className="text-center">
                              <div className="font-semibold text-gray-900">
                                {new Date(flight.arrival_time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                              </div>
                              <div className="text-sm text-gray-500">{flight.destination}</div>
                            </div>
                            
                            <div className="text-center">
                              <div className="flex items-center gap-1 text-sm text-gray-600">
                                <Clock className="w-4 h-4" />
                                {formatDuration(flight.duration)}
                              </div>
                              <div className="text-sm text-gray-500">
                                {flight.stops === 0 ? 'Direct' : `${flight.stops} stops`}
                              </div>
                            </div>
                          </div>
                          
                          <div className="text-right">
                            <div className="text-2xl font-bold text-green-600">
                              {formatPrice(flight.price, flight.currency)}
                            </div>
                            <div className="text-sm text-gray-500 mb-2">
                              {flight.airline}
                            </div>
                            {selectedFlight?.id === flight.id && (
                              <Badge className="bg-green-500">Selected</Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Hotels */}
            {tripSuggestion.hotels && tripSuggestion.hotels.length > 0 && (
              <Card className="shadow-lg">
                <CardHeader className="bg-gradient-to-r from-purple-500 to-pink-500 text-white">
                  <CardTitle className="flex items-center gap-2">
                    <MapPin className="w-5 h-5" />
                    Choose Your Hotel
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {tripSuggestion.hotels.map((hotel, index) => (
                      <div 
                        key={hotel.id} 
                        className={`border rounded-lg overflow-hidden cursor-pointer transition-all duration-200 ${
                          selectedHotel?.id === hotel.id 
                            ? 'border-purple-500 bg-purple-50 shadow-md' 
                            : 'border-gray-200 hover:border-purple-300 hover:shadow-sm'
                        }`}
                        onClick={() => setSelectedHotel(hotel)}
                      >
                        {/* Hotel Image */}
                        {hotel.image_url && (
                          <div className="relative h-40 overflow-hidden">
                            <img 
                              src={hotel.image_url} 
                              alt={hotel.name}
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute top-2 right-2">
                              <input
                                type="radio"
                                checked={selectedHotel?.id === hotel.id}
                                onChange={() => setSelectedHotel(hotel)}
                                className="w-4 h-4 text-purple-600"
                              />
                            </div>
                            {selectedHotel?.id === hotel.id && (
                              <div className="absolute bottom-2 right-2">
                                <Badge className="bg-purple-500">Selected</Badge>
                              </div>
                            )}
                          </div>
                        )}
                        
                        <div className="p-4 space-y-3">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <h4 className="font-semibold text-gray-900 truncate">{hotel.name}</h4>
                              {hotel.rating && (
                                <div className="flex items-center gap-1 mt-1">
                                  {[...Array(5)].map((_, i) => (
                                    <Star 
                                      key={i} 
                                      className={`w-4 h-4 ${i < hotel.rating ? 'text-yellow-400 fill-current' : 'text-gray-300'}`} 
                                    />
                                  ))}
                                  <span className="text-sm text-gray-600 ml-1">({hotel.rating})</span>
                                </div>
                              )}
                            </div>
                            {!hotel.image_url && (
                              <input
                                type="radio"
                                checked={selectedHotel?.id === hotel.id}
                                onChange={() => setSelectedHotel(hotel)}
                                className="w-4 h-4 text-purple-600 ml-2"
                              />
                            )}
                          </div>
                          
                          <div className="text-sm text-gray-600">
                            {hotel.address}
                          </div>
                          
                          {hotel.description && (
                            <div className="text-sm text-gray-500 line-clamp-2">
                              {hotel.description}
                            </div>
                          )}
                          
                          <div className="flex items-center justify-between">
                            <div className="text-lg font-bold text-purple-600">
                              {formatPrice(hotel.price, hotel.currency)}
                            </div>
                            <div className="text-sm text-gray-500">per night</div>
                          </div>
                          
                          {selectedHotel?.id === hotel.id && !hotel.image_url && (
                            <Badge className="bg-purple-500 w-full justify-center">Selected</Badge>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Booking Section */}
            {selectedFlight && selectedHotel && (
              <Card className="shadow-lg bg-gradient-to-r from-amber-50 to-orange-50 border-amber-200">
                <CardHeader className="bg-gradient-to-r from-amber-500 to-orange-500 text-white">
                  <CardTitle className="flex items-center gap-2">
                    <Star className="w-5 h-5" />
                    Complete Your Booking
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-6">
                    {/* Selection Summary */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <h4 className="font-semibold text-gray-900">Selected Flight</h4>
                        <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                          <div className="text-sm text-gray-600">
                            {selectedFlight.airline} • {new Date(selectedFlight.departure_time).toLocaleDateString()}
                          </div>
                          <div className="font-semibold text-green-700">
                            {selectedFlight.origin} → {selectedFlight.destination}
                          </div>
                          <div className="text-sm text-gray-600">
                            {formatPrice(selectedFlight.price, selectedFlight.currency)}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h4 className="font-semibold text-gray-900">Selected Hotel</h4>
                        <div className="p-3 bg-purple-50 rounded-lg border border-purple-200">
                          <div className="font-semibold text-purple-700">
                            {selectedHotel.name}
                          </div>
                          <div className="text-sm text-gray-600">
                            {selectedHotel.rating && `${selectedHotel.rating}⭐ • `}
                            {formatPrice(selectedHotel.price, selectedHotel.currency)} per night
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Budget Breakdown */}
                    <div className="border-t pt-4 space-y-3">
                      <div className="text-lg font-semibold text-gray-900">Budget Breakdown:</div>
                      
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span>Flight:</span>
                          <span>{formatPrice(selectedFlight.price, 'GBP')}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Hotel ({tripSuggestion.days_available} nights):</span>
                          <span>{formatPrice(selectedHotel.price * tripSuggestion.days_available, 'GBP')}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Daily expenses ({tripSuggestion.days_available} days):</span>
                          <span>{formatPrice(tripSuggestion.destination.average_cost_per_day * 0.79 * tripSuggestion.days_available, 'GBP')}</span>
                        </div>
                        <div className="border-t pt-2 flex justify-between items-center text-xl font-bold">
                          <span>Total Cost:</span>
                          <span className="text-amber-600">
                            {formatPrice(
                              selectedFlight.price + 
                              selectedHotel.price * tripSuggestion.days_available + 
                              (tripSuggestion.destination.average_cost_per_day * 0.79 * tripSuggestion.days_available),
                              'GBP'
                            )}
                          </span>
                        </div>
                        
                        {/* Budget Status */}
                        {(() => {
                          const totalCost = selectedFlight.price + 
                                          selectedHotel.price * tripSuggestion.days_available + 
                                          (tripSuggestion.destination.average_cost_per_day * 0.79 * tripSuggestion.days_available);
                          const budgetUsed = (totalCost / parseFloat(formData.budget)) * 100;
                          const isOverBudget = totalCost > parseFloat(formData.budget);
                          
                          return (
                            <div className={`p-3 rounded-lg ${isOverBudget ? 'bg-red-50 border border-red-200' : 'bg-green-50 border border-green-200'}`}>
                              <div className="flex justify-between items-center text-sm">
                                <span>Budget Used:</span>
                                <span className={`font-semibold ${isOverBudget ? 'text-red-700' : 'text-green-700'}`}>
                                  {budgetUsed.toFixed(1)}% of {formatPrice(parseFloat(formData.budget), 'GBP')}
                                </span>
                              </div>
                              {isOverBudget && (
                                <div className="text-xs text-red-600 mt-1">
                                  ⚠️ This selection exceeds your budget by {formatPrice(totalCost - parseFloat(formData.budget), 'GBP')}
                                </div>
                              )}
                              {!isOverBudget && (
                                <div className="text-xs text-green-600 mt-1">
                                  ✅ Within budget! You have {formatPrice(parseFloat(formData.budget) - totalCost, 'GBP')} remaining
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Email Input */}
                    <div>
                      <Label htmlFor="email" className="text-sm font-medium">
                        Email Address (for booking confirmation)
                      </Label>
                      <Input
                        id="email"
                        type="email"
                        placeholder="your.email@example.com"
                        value={userEmail}
                        onChange={(e) => setUserEmail(e.target.value)}
                        className="mt-1"
                      />
                    </div>

                    {/* Payment Method Selection */}
                    <div className="space-y-4">
                      <Label className="text-sm font-medium">Payment Method</Label>
                      
                      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                        {[
                          { value: 'card', label: '💳 Card' },
                          { value: 'paypal', label: '🏦 PayPal' },
                          { value: 'apple_pay', label: '📱 Apple Pay' },
                          { value: 'google_pay', label: '📱 Google Pay' },
                          { value: 'bank_transfer', label: '🏛️ Bank Transfer' }
                        ].map((method) => (
                          <button
                            key={method.value}
                            type="button"
                            onClick={() => setPaymentMethod(prev => ({ ...prev, type: method.value }))}
                            className={`p-3 text-sm rounded-lg border transition-colors ${
                              paymentMethod.type === method.value
                                ? 'border-amber-500 bg-amber-50 text-amber-700'
                                : 'border-gray-200 hover:border-amber-300'
                            }`}
                          >
                            {method.label}
                          </button>
                        ))}
                      </div>

                      {/* Card Payment Form */}
                      {paymentMethod.type === 'card' && (
                        <div className="space-y-3 p-4 bg-gray-50 rounded-lg">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <Label htmlFor="cardNumber" className="text-sm">Card Number</Label>
                              <Input
                                id="cardNumber"
                                placeholder="1234 5678 9012 3456"
                                value={paymentMethod.cardNumber}
                                onChange={(e) => {
                                  let value = e.target.value.replace(/\s/g, '').replace(/[^0-9]/gi, '');
                                  value = value.match(/.{1,4}/g)?.join(' ') || value;
                                  setPaymentMethod(prev => ({ ...prev, cardNumber: value }));
                                }}
                                maxLength={19}
                              />
                            </div>
                            <div>
                              <Label htmlFor="cardHolder" className="text-sm">Cardholder Name</Label>
                              <Input
                                id="cardHolder"
                                placeholder="John Smith"
                                value={paymentMethod.cardHolderName}
                                onChange={(e) => setPaymentMethod(prev => ({ ...prev, cardHolderName: e.target.value }))}
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-3">
                            <div>
                              <Label htmlFor="expiryMonth" className="text-sm">Month</Label>
                              <Select value={paymentMethod.expiryMonth} onValueChange={(value) => setPaymentMethod(prev => ({ ...prev, expiryMonth: value }))}>
                                <SelectTrigger>
                                  <SelectValue placeholder="MM" />
                                </SelectTrigger>
                                <SelectContent>
                                  {Array.from({ length: 12 }, (_, i) => (
                                    <SelectItem key={i + 1} value={(i + 1).toString().padStart(2, '0')}>
                                      {(i + 1).toString().padStart(2, '0')}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <Label htmlFor="expiryYear" className="text-sm">Year</Label>
                              <Select value={paymentMethod.expiryYear} onValueChange={(value) => setPaymentMethod(prev => ({ ...prev, expiryYear: value }))}>
                                <SelectTrigger>
                                  <SelectValue placeholder="YYYY" />
                                </SelectTrigger>
                                <SelectContent>
                                  {Array.from({ length: 20 }, (_, i) => (
                                    <SelectItem key={2024 + i} value={(2024 + i).toString()}>
                                      {2024 + i}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <Label htmlFor="cvv" className="text-sm">CVV</Label>
                              <Input
                                id="cvv"
                                placeholder="123"
                                value={paymentMethod.cvv}
                                onChange={(e) => setPaymentMethod(prev => ({ ...prev, cvv: e.target.value.replace(/[^0-9]/g, '') }))}
                                maxLength={4}
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      {/* PayPal Payment Form */}
                      {paymentMethod.type === 'paypal' && (
                        <div className="space-y-3 p-4 bg-blue-50 rounded-lg">
                          <div>
                            <Label htmlFor="paypalEmail" className="text-sm">PayPal Email Address</Label>
                            <Input
                              id="paypalEmail"
                              type="email"
                              placeholder="your.email@example.com"
                              value={paymentMethod.paypalEmail}
                              onChange={(e) => setPaymentMethod(prev => ({ ...prev, paypalEmail: e.target.value }))}
                            />
                          </div>
                        </div>
                      )}

                      {/* Bank Transfer Form */}
                      {paymentMethod.type === 'bank_transfer' && (
                        <div className="space-y-3 p-4 bg-green-50 rounded-lg">
                          <div>
                            <Label htmlFor="bankAccount" className="text-sm">Bank Account Number</Label>
                            <Input
                              id="bankAccount"
                              placeholder="12345678"
                              value={paymentMethod.bankAccount}
                              onChange={(e) => setPaymentMethod(prev => ({ ...prev, bankAccount: e.target.value }))}
                            />
                          </div>
                        </div>
                      )}

                      {/* Digital Wallet Info */}
                      {(paymentMethod.type === 'apple_pay' || paymentMethod.type === 'google_pay') && (
                        <div className="p-4 bg-purple-50 rounded-lg">
                          <p className="text-sm text-purple-700">
                            You'll be redirected to {paymentMethod.type === 'apple_pay' ? 'Apple Pay' : 'Google Pay'} to complete your payment securely.
                          </p>
                        </div>
                      )}
                    </div>

                      {(() => {
                        const totalCost = selectedFlight.price + 
                                        selectedHotel.price * tripSuggestion.days_available + 
                                        (tripSuggestion.destination.average_cost_per_day * 0.79 * tripSuggestion.days_available);
                        const isOverBudget = totalCost > parseFloat(formData.budget);
                        
                        return (
                          <Button 
                            onClick={handleBookTrip}
                            disabled={isOverBudget || isProcessingPayment}
                            className={`w-full font-semibold py-3 px-8 rounded-lg shadow-lg hover:shadow-xl transition-all duration-300 ${
                              isOverBudget || isProcessingPayment
                                ? 'bg-gray-400 text-gray-200 cursor-not-allowed' 
                                : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white'
                            }`}
                          >
                            {isProcessingPayment ? (
                              <div className="flex items-center gap-2">
                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                Processing Payment...
                              </div>
                            ) : (
                              <>
                                <Star className="w-5 h-5 mr-2" />
                                {isOverBudget ? 'Over Budget - Cannot Book' : `Pay ${formatPrice(totalCost, 'GBP')} & Book Trip`}
                              </>
                            )}
                          </Button>
                        );
                      })()}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

          </div>
        )}

        {/* Booking Summary Screen */}
        {showSummary && bookingConfirmation && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
              
              {/* Header */}
              <div className="bg-gradient-to-r from-green-500 to-emerald-500 text-white p-6 rounded-t-xl">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-3xl font-bold mb-2">🎉 Booking Confirmed!</h2>
                    <p className="text-green-100">Your amazing trip is all set</p>
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-green-100">Confirmation Number</div>
                    <div className="text-xl font-bold">{bookingConfirmation.confirmation_number}</div>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-6">
                
                {/* Trip Overview */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  {/* Destination */}
                  <Card className="overflow-hidden">
                    <div className="relative">
                      {bookingConfirmation.destination.image_url && (
                        <img 
                          src={bookingConfirmation.destination.image_url} 
                          alt={`${bookingConfirmation.destination.city}, ${bookingConfirmation.destination.country}`}
                          className="w-full h-32 object-cover"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                      <div className="absolute bottom-2 left-4 text-white">
                        <h3 className="text-xl font-bold">
                          {bookingConfirmation.destination.city}, {bookingConfirmation.destination.country}
                        </h3>
                      </div>
                    </div>
                    <CardContent className="p-4">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                          <CalendarIcon className="w-4 h-4" />
                          {bookingConfirmation.days} days trip
                        </div>
                        {bookingConfirmation.weather && (
                          <div className="flex items-center gap-2 text-sm text-gray-600">
                            <Thermometer className="w-4 h-4" />
                            {Math.round(bookingConfirmation.weather.temperature)}°C - {bookingConfirmation.weather.description}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Booking Details */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Star className="w-5 h-5 text-yellow-500" />
                        Booking Details
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Booking ID:</span>
                        <span className="font-mono text-sm">{bookingConfirmation.booking_id.substring(0, 8)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Email:</span>
                        <span>{bookingConfirmation.user_email}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Booking Date:</span>
                        <span>{new Date(bookingConfirmation.booking_date).toLocaleDateString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Status:</span>
                        <Badge className="bg-green-500">Confirmed</Badge>
                      </div>
                      {bookingConfirmation.payment_confirmation && (
                        <>
                          <Separator />
                          <div className="flex justify-between">
                            <span className="text-gray-600">Payment Method:</span>
                            <span>{bookingConfirmation.payment_confirmation.payment_method}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Payment ID:</span>
                            <span className="font-mono text-sm">{bookingConfirmation.payment_confirmation.payment_id.substring(0, 8)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Payment Status:</span>
                            <Badge className="bg-green-500">Completed</Badge>
                          </div>
                        </>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* Flight Details */}
                <Card>
                  <CardHeader className="bg-blue-50">
                    <CardTitle className="flex items-center gap-2">
                      <Plane className="w-5 h-5 text-blue-600" />
                      Your Flight
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-6">
                        <div className="text-center">
                          <div className="font-semibold text-lg">
                            {new Date(bookingConfirmation.selectedFlight.departure_time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                          </div>
                          <div className="text-sm text-gray-500">{bookingConfirmation.selectedFlight.origin}</div>
                        </div>
                        
                        <div className="flex items-center gap-2 text-gray-400">
                          <div className="w-8 h-px bg-gray-300"></div>
                          <Plane className="w-5 h-5" />
                          <div className="w-8 h-px bg-gray-300"></div>
                        </div>
                        
                        <div className="text-center">
                          <div className="font-semibold text-lg">
                            {new Date(bookingConfirmation.selectedFlight.arrival_time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                          </div>
                          <div className="text-sm text-gray-500">{bookingConfirmation.selectedFlight.destination}</div>
                        </div>

                        <div className="text-center">
                          <div className="text-sm text-gray-600">
                            {formatDuration(bookingConfirmation.selectedFlight.duration)}
                          </div>
                          <div className="text-sm text-gray-500">
                            {bookingConfirmation.selectedFlight.stops === 0 ? 'Direct' : `${bookingConfirmation.selectedFlight.stops} stops`}
                          </div>
                        </div>
                      </div>
                      
                      <div className="text-right">
                        <div className="text-xl font-bold text-blue-600">
                          {formatPrice(bookingConfirmation.selectedFlight.price, 'GBP')}
                        </div>
                        <div className="text-sm text-gray-500">
                          {bookingConfirmation.selectedFlight.airline}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Hotel Details */}
                <Card>
                  <CardHeader className="bg-purple-50">
                    <CardTitle className="flex items-center gap-2">
                      <MapPin className="w-5 h-5 text-purple-600" />
                      Your Hotel
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="flex gap-4">
                      {bookingConfirmation.selectedHotel.image_url && (
                        <img 
                          src={bookingConfirmation.selectedHotel.image_url} 
                          alt={bookingConfirmation.selectedHotel.name}
                          className="w-24 h-24 object-cover rounded-lg"
                        />
                      )}
                      <div className="flex-1 space-y-2">
                        <h4 className="text-xl font-semibold">{bookingConfirmation.selectedHotel.name}</h4>
                        {bookingConfirmation.selectedHotel.rating && (
                          <div className="flex items-center gap-1">
                            {[...Array(5)].map((_, i) => (
                              <Star 
                                key={i} 
                                className={`w-4 h-4 ${i < bookingConfirmation.selectedHotel.rating ? 'text-yellow-400 fill-current' : 'text-gray-300'}`} 
                              />
                            ))}
                            <span className="text-sm text-gray-600 ml-1">({bookingConfirmation.selectedHotel.rating})</span>
                          </div>
                        )}
                        <div className="text-sm text-gray-600">{bookingConfirmation.selectedHotel.address}</div>
                        <div className="text-sm text-gray-500">{bookingConfirmation.selectedHotel.description}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-xl font-bold text-purple-600">
                          {formatPrice(bookingConfirmation.selectedHotel.price, 'GBP')}
                        </div>
                        <div className="text-sm text-gray-500">per night</div>
                        <div className="text-sm text-gray-500 mt-1">
                          {bookingConfirmation.days} nights
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Cost Breakdown */}
                <Card>
                  <CardHeader className="bg-amber-50">
                    <CardTitle className="flex items-center gap-2">
                      <DollarSign className="w-5 h-5 text-amber-600" />
                      Total Cost Breakdown
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6 space-y-3">
                    <div className="flex justify-between">
                      <span>Flight:</span>
                      <span>{formatPrice(bookingConfirmation.selectedFlight.price, 'GBP')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Hotel ({bookingConfirmation.days} nights):</span>
                      <span>{formatPrice(bookingConfirmation.selectedHotel.price * bookingConfirmation.days, 'GBP')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Daily expenses ({bookingConfirmation.days} days):</span>
                      <span>{formatPrice(bookingConfirmation.destination.average_cost_per_day * 0.79 * bookingConfirmation.days, 'GBP')}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between text-xl font-bold">
                      <span>Total:</span>
                      <span className="text-green-600">{formatPrice(bookingConfirmation.totalCost, 'GBP')}</span>
                    </div>
                  </CardContent>
                </Card>

                {/* Next Steps */}
                <Card className="bg-blue-50">
                  <CardContent className="p-6">
                    <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                      <Clock className="w-5 h-5 text-blue-600" />
                      What's Next?
                    </h3>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                        <span>Check your email for detailed booking confirmation</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                        <span>Download your tickets and hotel vouchers</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                        <span>Check passport validity and visa requirements</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                        <span>Contact us at support@luckytrip.com for any changes</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Action Buttons */}
                <div className="flex gap-4 pt-4">
                  <Button 
                    onClick={handleNewSearch}
                    className="flex-1 bg-gradient-to-r from-blue-600 to-orange-500 hover:from-blue-700 hover:to-orange-600 text-white"
                  >
                    Plan Another Trip
                  </Button>
                  <Button 
                    onClick={() => window.print()}
                    variant="outline"
                    className="flex-1"
                  >
                    Print Confirmation
                  </Button>
                </div>

              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

export default App;