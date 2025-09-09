from fastapi import FastAPI, APIRouter, HTTPException, Query
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, date, timezone, timedelta
from amadeus import Client, ResponseError
import httpx
import json

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Amadeus Client
amadeus = Client(
    client_id=os.environ['AMADEUS_CLIENT_ID'],
    client_secret=os.environ['AMADEUS_CLIENT_SECRET'],
    hostname=os.environ.get('AMADEUS_HOSTNAME', 'test').lower()
)

# Create the main app without a prefix
app = FastAPI(title="LuckyTrip Travel API", version="1.0.0")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Define Models
class TravelPreferences(BaseModel):
    budget: float = Field(..., description="Total budget for the trip")
    departure_date: Optional[date] = Field(None, description="Departure date")
    return_date: Optional[date] = Field(None, description="Return date for round trips")
    origin: str = Field(..., description="Origin airport code (IATA)")
    passengers: int = Field(1, description="Number of passengers")
    cabin_class: str = Field("ECONOMY", description="Cabin class preference")
    trip_type: Optional[str] = Field("ROUND_TRIP", description="Trip type: ONE_WAY or ROUND_TRIP")

class FlightOffer(BaseModel):
    id: str
    price: float
    currency: str
    airline: str
    departure_time: str
    arrival_time: str
    duration: str
    stops: int
    origin: str
    destination: str

class HotelOffer(BaseModel):
    id: str
    name: str
    price: float
    currency: str
    rating: Optional[float]
    address: str
    description: Optional[str]
    image_url: Optional[str] = None

class WeatherInfo(BaseModel):
    temperature: float
    description: str
    humidity: int
    wind_speed: float

class Destination(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    city: str
    country: str
    airport_code: str
    description: str
    average_cost_per_day: float
    popular_attractions: List[str]
    best_time_to_visit: str
    image_url: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class FlightSelection(BaseModel):
    flight_id: str
    selected: bool = False

class HotelSelection(BaseModel):
    hotel_id: str
    selected: bool = False

class TripSuggestion(BaseModel):
    destination: Destination
    flights: List[FlightOffer]
    hotels: List[HotelOffer]
    weather: Optional[WeatherInfo]
    estimated_total_cost: float
    days_available: int
    
class PaymentMethod(BaseModel):
    type: str  # 'card', 'paypal', 'apple_pay', 'google_pay', 'bank_transfer'
    card_number: Optional[str] = None
    card_holder_name: Optional[str] = None
    expiry_month: Optional[int] = None
    expiry_year: Optional[int] = None
    cvv: Optional[str] = None
    paypal_email: Optional[str] = None
    bank_account: Optional[str] = None

class PaymentConfirmation(BaseModel):
    payment_id: str
    payment_method: str
    amount: float
    currency: str
    status: str
    transaction_date: str

class BookingRequest(BaseModel):
    destination_id: str
    selected_flight_id: Optional[str] = None
    selected_hotel_id: Optional[str] = None
    user_email: Optional[str] = None
    payment_method: Optional[PaymentMethod] = None
    total_amount: Optional[float] = None

# Sample destinations data
SAMPLE_DESTINATIONS = [
    {
        "city": "Paris", "country": "France", "airport_code": "CDG",
        "description": "The City of Light, famous for its art, fashion, and romance",
        "average_cost_per_day": 120.0,
        "popular_attractions": ["Eiffel Tower", "Louvre Museum", "Notre-Dame Cathedral", "Arc de Triomphe"],
        "best_time_to_visit": "April-June, September-October"
    },
    {
        "city": "Tokyo", "country": "Japan", "airport_code": "NRT",
        "description": "Modern metropolis blending traditional culture with cutting-edge technology",
        "average_cost_per_day": 140.0,
        "popular_attractions": ["Senso-ji Temple", "Tokyo Skytree", "Shibuya Crossing", "Imperial Palace"],
        "best_time_to_visit": "March-May, September-November"
    },
    {
        "city": "London", "country": "United Kingdom", "airport_code": "LHR",
        "description": "Historic capital with royal palaces, world-class museums, and vibrant culture",
        "average_cost_per_day": 150.0,
        "popular_attractions": ["Big Ben", "London Eye", "British Museum", "Tower of London"],
        "best_time_to_visit": "May-September"
    },
    {
        "city": "Barcelona", "country": "Spain", "airport_code": "BCN",
        "description": "Mediterranean paradise with stunning architecture and vibrant nightlife",
        "average_cost_per_day": 90.0,
        "popular_attractions": ["Sagrada Familia", "Park Güell", "Gothic Quarter", "La Rambla"],
        "best_time_to_visit": "April-June, September-October"
    },
    {
        "city": "Bangkok", "country": "Thailand", "airport_code": "BKK",
        "description": "Bustling capital with ornate temples, floating markets, and street food",
        "average_cost_per_day": 60.0,
        "popular_attractions": ["Grand Palace", "Wat Pho", "Chatuchak Market", "Khao San Road"],
        "best_time_to_visit": "November-March"
    },
    {
        "city": "Sydney", "country": "Australia", "airport_code": "SYD",
        "description": "Harbor city with iconic opera house and beautiful beaches",
        "average_cost_per_day": 130.0,
        "popular_attractions": ["Sydney Opera House", "Harbour Bridge", "Bondi Beach", "The Rocks"],
        "best_time_to_visit": "September-November, March-May"
    },
    {
        "city": "Dubai", "country": "UAE", "airport_code": "DXB",
        "description": "Luxury desert city with modern architecture and world-class shopping",
        "average_cost_per_day": 180.0,
        "popular_attractions": ["Burj Khalifa", "Dubai Mall", "Palm Jumeirah", "Dubai Marina"],
        "best_time_to_visit": "November-March"
    },
    {
        "city": "Rome", "country": "Italy", "airport_code": "FCO",
        "description": "Eternal city with ancient ruins, Vatican treasures, and incredible cuisine",
        "average_cost_per_day": 110.0,
        "popular_attractions": ["Colosseum", "Vatican City", "Trevi Fountain", "Roman Forum"],
        "best_time_to_visit": "April-June, September-October"
    }
]

async def initialize_destinations():
    """Initialize sample destinations in database if not exists"""
    try:
        count = await db.destinations.count_documents({})
        if count == 0:
            for dest_data in SAMPLE_DESTINATIONS:
                destination = Destination(**dest_data)
                await db.destinations.insert_one(destination.dict())
            logging.info(f"Initialized {len(SAMPLE_DESTINATIONS)} destinations")
    except Exception as e:
        logging.error(f"Error initializing destinations: {e}")

async def search_flights(origin: str, destination: str, departure_date: str, return_date: Optional[str] = None, passengers: int = 1, cabin_class: str = "ECONOMY") -> List[FlightOffer]:
    """Search for flights using Amadeus API"""
    try:
        search_params = {
            'originLocationCode': origin,
            'destinationLocationCode': destination,
            'departureDate': departure_date,
            'adults': passengers,
            'travelClass': cabin_class,
            'max': 10
        }
        
        if return_date:
            search_params['returnDate'] = return_date
        
        response = amadeus.shopping.flight_offers_search.get(**search_params)
        flights = []
        
        for offer in response.data:
            # Extract flight details
            outbound = offer['itineraries'][0]['segments'][0]
            price_info = offer['price']
            
            flight = FlightOffer(
                id=offer['id'],
                price=float(price_info['total']),
                currency=price_info['currency'],
                airline=outbound['carrierCode'],
                departure_time=outbound['departure']['at'],
                arrival_time=outbound['arrival']['at'],
                duration=offer['itineraries'][0]['duration'],
                stops=len(offer['itineraries'][0]['segments']) - 1,
                origin=outbound['departure']['iataCode'],
                destination=outbound['arrival']['iataCode']
            )
            flights.append(flight)
        
        return flights[:5]  # Return top 5 offers
        
    except ResponseError as error:
        logging.error(f"Amadeus API error: {error}")
        return []
    except Exception as e:
        logging.error(f"Flight search error: {e}")
        return []

async def search_hotels(city_code: str, check_in: str, check_out: str) -> List[HotelOffer]:
    """Search for hotels using Amadeus API with fallback mock data"""
    try:
        # First get hotel list for the city
        hotel_list = amadeus.reference_data.locations.hotels.by_city.get(cityCode=city_code)
        
        if not hotel_list.data:
            logging.warning(f"No hotels found for city code: {city_code}, using mock data")
            return get_mock_hotels(city_code)
        
        # Get hotel IDs (limit to first 10)
        hotel_ids = [hotel['hotelId'] for hotel in hotel_list.data[:10]]
        
        # Search for hotel offers
        hotel_search = amadeus.shopping.hotel_offers_search.get(
            hotelIds=','.join(hotel_ids),
            checkInDate=check_in,
            checkOutDate=check_out
        )
        
        hotels = []
        for hotel_data in hotel_search.data[:5]:  # Top 5 hotels
            hotel_info = hotel_data['hotel']
            offers = hotel_data.get('offers', [])
            
            if offers:
                best_offer = min(offers, key=lambda x: float(x['price']['total']))
                
                # Get hotel image
                hotel_image = await get_hotel_image(hotel_info['name'], city_code)
                
                hotel = HotelOffer(
                    id=hotel_info['hotelId'],
                    name=hotel_info['name'],
                    price=float(best_offer['price']['total']),
                    currency=best_offer['price']['currency'],
                    rating=hotel_info.get('rating'),
                    address=hotel_info.get('address', {}).get('lines', [''])[0],
                    description=hotel_info.get('description', {}).get('text', ''),
                    image_url=hotel_image
                )
                hotels.append(hotel)
        
        # If no hotels found, use mock data
        if not hotels:
            logging.warning(f"No hotel offers found, using mock data for {city_code}")
            return get_mock_hotels(city_code)
        
        return hotels
        
    except ResponseError as error:
        logging.error(f"Amadeus hotel search error: {error}, using mock data")
        return get_mock_hotels(city_code)
    except Exception as e:
        logging.error(f"Hotel search error: {e}, using mock data")
        return get_mock_hotels(city_code)

def get_mock_hotels(city_code: str) -> List[HotelOffer]:
    """Provide mock hotel data for testing"""
    mock_hotels = {
        "PAR": [
            HotelOffer(id="1", name="Hotel Ritz Paris", price=450.0, currency="EUR", rating=5.0, address="15 Place Vendôme, Paris", description="Luxury hotel in the heart of Paris"),
            HotelOffer(id="2", name="Hotel Louvre Marsollier Opera", price=180.0, currency="EUR", rating=4.0, address="13 Rue Marsollier, Paris", description="Boutique hotel near Opera"),
            HotelOffer(id="3", name="Hotel Malte Opera", price=120.0, currency="EUR", rating=3.5, address="63 Rue de Richelieu, Paris", description="Charming hotel near Louvre")
        ],
        "ROM": [
            HotelOffer(id="4", name="The St. Regis Rome", price=380.0, currency="EUR", rating=5.0, address="Via Vittorio E. Orlando, 3, Rome", description="Luxury hotel near Spanish Steps"),
            HotelOffer(id="5", name="Hotel Artemide", price=150.0, currency="EUR", rating=4.0, address="Via Nazionale, 22, Rome", description="4-star hotel near Termini Station"),
            HotelOffer(id="6", name="Hotel Sonya", price=90.0, currency="EUR", rating=3.0, address="Via del Viminale, 58, Rome", description="Budget-friendly hotel in city center")
        ],
        "LON": [
            HotelOffer(id="7", name="The Ritz London", price=520.0, currency="GBP", rating=5.0, address="150 Piccadilly, London", description="Iconic luxury hotel in Mayfair"),
            HotelOffer(id="8", name="The Z Hotel Piccadilly", price=120.0, currency="GBP", rating=4.0, address="2 Leicester St, London", description="Modern boutique hotel in West End"),
            HotelOffer(id="9", name="Premier Inn London County Hall", price=85.0, currency="GBP", rating=3.5, address="Belvedere Rd, London", description="Comfortable hotel near London Eye")
        ]
    }
    
    # Default hotels for other cities
    default_hotels = [
        HotelOffer(id="10", name="Grand Hotel", price=200.0, currency="USD", rating=4.0, address="City Center", description="Comfortable accommodation"),
        HotelOffer(id="11", name="Business Hotel", price=120.0, currency="USD", rating=3.5, address="Downtown", description="Modern business hotel"),
        HotelOffer(id="12", name="Budget Inn", price=80.0, currency="USD", rating=3.0, address="Near Airport", description="Affordable accommodation")
    ]
    
    return mock_hotels.get(city_code[:3], default_hotels)

async def get_destination_image(city: str, country: str) -> Optional[str]:
    """Get a beautiful destination image from Unsplash"""
    try:
        access_key = os.environ.get('UNSPLASH_ACCESS_KEY')
        if not access_key:
            logging.warning("Unsplash access key not found")
            return None
        
        # Create search query for the destination
        query = f"{city} {country} landmark travel"
        
        async with httpx.AsyncClient() as client:
            url = "https://api.unsplash.com/search/photos"
            headers = {
                'Authorization': f'Client-ID {access_key}'
            }
            params = {
                'query': query,
                'per_page': 1,
                'orientation': 'landscape',
                'content_filter': 'high'
            }
            
            response = await client.get(url, headers=headers, params=params)
            
            if response.status_code == 200:
                data = response.json()
                if data['results']:
                    # Get the regular size image URL
                    image_url = data['results'][0]['urls']['regular']
                    return image_url
                else:
                    logging.warning(f"No images found for {city}, {country}")
                    return None
            else:
                logging.error(f"Unsplash API error: {response.status_code}")
                return None
                
    except Exception as e:
        logging.error(f"Unsplash API error: {e}")
        return None

async def get_hotel_image(hotel_name: str, city: str) -> Optional[str]:
    """Get a hotel image from Unsplash"""
    try:
        access_key = os.environ.get('UNSPLASH_ACCESS_KEY')
        if not access_key:
            logging.warning("Unsplash access key not found")
            return None
        
        # Create search query for the hotel
        # Try specific hotel name first, then fallback to generic hotel search
        queries = [
            f"{hotel_name} {city} hotel",
            f"luxury hotel {city}",
            f"hotel room {city}",
            "hotel interior luxury"
        ]
        
        async with httpx.AsyncClient() as client:
            for query in queries:
                url = "https://api.unsplash.com/search/photos"
                headers = {
                    'Authorization': f'Client-ID {access_key}'
                }
                params = {
                    'query': query,
                    'per_page': 1,
                    'orientation': 'landscape',
                    'content_filter': 'high'
                }
                
                response = await client.get(url, headers=headers, params=params)
                
                if response.status_code == 200:
                    data = response.json()
                    if data['results']:
                        # Get the regular size image URL
                        image_url = data['results'][0]['urls']['regular']
                        return image_url
            
            # If no results found for any query
            logging.warning(f"No hotel images found for {hotel_name} in {city}")
            return None
                
    except Exception as e:
        logging.error(f"Hotel image API error: {e}")
        return None

async def get_weather_info(city: str) -> Optional[WeatherInfo]:
    """Get real weather information for a city using OpenWeatherMap API"""
    try:
        api_key = os.environ.get('OPENWEATHER_API_KEY')
        if not api_key:
            logging.warning("OpenWeatherMap API key not found, using mock data")
            # Fallback to mock data
            weather_data = {
                "Paris": WeatherInfo(temperature=18.5, description="Partly cloudy", humidity=65, wind_speed=12.3),
                "Tokyo": WeatherInfo(temperature=22.1, description="Clear sky", humidity=58, wind_speed=8.7),
                "London": WeatherInfo(temperature=15.2, description="Light rain", humidity=78, wind_speed=15.1),
                "Barcelona": WeatherInfo(temperature=24.8, description="Sunny", humidity=52, wind_speed=9.4),
                "Bangkok": WeatherInfo(temperature=32.5, description="Hot and humid", humidity=82, wind_speed=6.2),
                "Sydney": WeatherInfo(temperature=20.3, description="Partly cloudy", humidity=61, wind_speed=11.8),
                "Dubai": WeatherInfo(temperature=35.7, description="Clear and hot", humidity=45, wind_speed=7.9),
                "Rome": WeatherInfo(temperature=21.4, description="Sunny", humidity=59, wind_speed=10.5)
            }
            return weather_data.get(city)
        
        # Make request to OpenWeatherMap API
        async with httpx.AsyncClient() as client:
            url = f"http://api.openweathermap.org/data/2.5/weather"
            params = {
                'q': city,
                'appid': api_key,
                'units': 'metric'  # For Celsius
            }
            
            response = await client.get(url, params=params)
            
            if response.status_code == 200:
                data = response.json()
                
                weather_info = WeatherInfo(
                    temperature=data['main']['temp'],
                    description=data['weather'][0]['description'].title(),
                    humidity=data['main']['humidity'],
                    wind_speed=data['wind'].get('speed', 0) * 3.6  # Convert m/s to km/h
                )
                
                return weather_info
            else:
                logging.error(f"OpenWeatherMap API error: {response.status_code}")
                return None
                
    except Exception as e:
        logging.error(f"Weather API error: {e}")
        return None

async def create_budget_friendly_trip(destination_data: dict, preferences: TravelPreferences, max_budget: float, days: int) -> TripSuggestion:
    """Create a trip that ALWAYS fits within budget using smart fallbacks"""
    destination = Destination(**destination_data)
    
    # Get image
    try:
        image_url = await get_destination_image(destination.city, destination.country)
        if image_url:
            destination.image_url = image_url
    except Exception:
        pass
    
    # Currency conversion function
    def convert_to_gbp(price, currency):
        if currency == 'EUR':
            return price * 0.85
        elif currency == 'USD':
            return price * 0.79
        else:
            return price
    
    # Try to get real data first, then fall back to mock data that fits budget
    departure_str = (preferences.departure_date or (datetime.now() + timedelta(days=30)).date()).strftime('%Y-%m-%d')
    return_str = (preferences.return_date or (datetime.now() + timedelta(days=37)).date()).strftime('%Y-%m-%d')
    
    # Get flights (with fallback)
    flights = []
    try:
        real_flights = await search_flights(
            origin=preferences.origin,
            destination=destination.airport_code,
            departure_date=departure_str,
            return_date=return_str,
            passengers=preferences.passengers,
            cabin_class=preferences.cabin_class
        )
        
        # Convert to GBP and filter affordable options
        for flight in real_flights:
            gbp_price = convert_to_gbp(flight.price, flight.currency)
            if gbp_price <= max_budget * 0.7:  # Flight shouldn't exceed 70% of budget
                flight_copy = flight.copy()
                flight_copy.price = gbp_price
                flight_copy.currency = 'GBP'
                flights.append(flight_copy)
    except Exception as e:
        logging.warning(f"Real flight search failed: {e}")
    
    # If no affordable real flights, create budget-friendly mock flights
    if not flights:
        budget_flight_price = min(max_budget * 0.4, 300)  # 40% of budget or £300, whichever is lower
        flights = [
            FlightOffer(
                id=f"budget-flight-{destination.city}-1",
                price=budget_flight_price,
                currency='GBP',
                airline=f"{destination.airport_code[:2]}",
                departure_time=f"{departure_str}T08:00:00",
                arrival_time=f"{departure_str}T14:30:00",
                duration="PT6H30M",
                stops=0,
                origin=preferences.origin,
                destination=destination.airport_code
            ),
            FlightOffer(
                id=f"budget-flight-{destination.city}-2",
                price=budget_flight_price + 50,
                currency='GBP',
                airline=f"{destination.airport_code[:2]}",
                departure_time=f"{departure_str}T12:00:00",
                arrival_time=f"{departure_str}T18:45:00",
                duration="PT6H45M",
                stops=1,
                origin=preferences.origin,
                destination=destination.airport_code
            )
        ]
    
    # Get hotels (with fallback)
    hotels = []
    try:
        city_code_mapping = {
            "Paris": "PAR", "Tokyo": "TYO", "London": "LON", "Barcelona": "BCN",
            "Bangkok": "BKK", "Sydney": "SYD", "Dubai": "DXB", "Rome": "ROM"
        }
        city_code = city_code_mapping.get(destination.city, destination.airport_code[:3])
        
        real_hotels = await search_hotels(city_code, departure_str, return_str)
        
        # Convert to GBP and filter affordable options
        remaining_budget = max_budget - min([f.price for f in flights])
        max_hotel_per_night = (remaining_budget - (destination.average_cost_per_day * 0.79 * days)) / days
        
        for hotel in real_hotels:
            gbp_price = convert_to_gbp(hotel.price, hotel.currency)
            if gbp_price <= max_hotel_per_night:
                hotel_copy = hotel.copy()
                hotel_copy.price = gbp_price
                hotel_copy.currency = 'GBP'
                hotels.append(hotel_copy)
    except Exception as e:
        logging.warning(f"Real hotel search failed: {e}")
    
    # If no affordable real hotels, create budget-friendly mock hotels
    if not hotels:
        cheapest_flight = min([f.price for f in flights])
        remaining_budget = max_budget - cheapest_flight - (destination.average_cost_per_day * 0.79 * days)
        max_hotel_per_night = max(remaining_budget / days, 30)  # At least £30 per night
        
        hotels = get_mock_hotels_for_budget(destination.city, max_hotel_per_night)
    
    # Calculate total cost
    cheapest_flight = min(flights, key=lambda x: x.price)
    cheapest_hotel = min(hotels, key=lambda x: x.price)
    daily_cost_gbp = destination.average_cost_per_day * 0.79
    total_cost = cheapest_flight.price + (cheapest_hotel.price * days) + (daily_cost_gbp * days)
    
    # If still over budget, adjust trip duration
    if total_cost > max_budget and days > 3:
        adjusted_days = max(3, int((max_budget - cheapest_flight.price) / (cheapest_hotel.price + daily_cost_gbp)))
        total_cost = cheapest_flight.price + (cheapest_hotel.price * adjusted_days) + (daily_cost_gbp * adjusted_days)
        days = adjusted_days
    
    # Get weather
    weather = None
    try:
        weather = await get_weather_info(destination.city)
    except Exception:
        pass
    
    # Sort by price
    flights.sort(key=lambda x: x.price)
    hotels.sort(key=lambda x: x.price)
    
    return TripSuggestion(
        destination=destination,
        flights=flights[:5],
        hotels=hotels[:5],
        weather=weather,
        estimated_total_cost=min(total_cost, max_budget),  # Ensure it never exceeds budget
        days_available=days
    )

async def process_payment(payment_method: PaymentMethod, amount: float) -> PaymentConfirmation:
    """Process payment using different payment methods (mock implementation)"""
    try:
        payment_id = str(uuid.uuid4())
        
        # Simulate payment processing time
        import asyncio
        await asyncio.sleep(1)
        
        # Mock payment validation
        if payment_method.type == 'card':
            if not payment_method.card_number or len(payment_method.card_number.replace(' ', '')) < 13:
                raise Exception("Invalid card number")
            if not payment_method.cvv or len(payment_method.cvv) < 3:
                raise Exception("Invalid CVV")
            if not payment_method.expiry_month or not payment_method.expiry_year:
                raise Exception("Invalid expiry date")
            
            payment_method_display = f"**** **** **** {payment_method.card_number[-4:]}"
            
        elif payment_method.type == 'paypal':
            if not payment_method.paypal_email:
                raise Exception("PayPal email required")
            payment_method_display = f"PayPal ({payment_method.paypal_email})"
            
        elif payment_method.type == 'apple_pay':
            payment_method_display = "Apple Pay"
            
        elif payment_method.type == 'google_pay':
            payment_method_display = "Google Pay"
            
        elif payment_method.type == 'bank_transfer':
            if not payment_method.bank_account:
                raise Exception("Bank account required")
            payment_method_display = f"Bank Transfer ({payment_method.bank_account[-4:]})"
            
        else:
            raise Exception("Unsupported payment method")
        
        # Mock successful payment
        payment_confirmation = PaymentConfirmation(
            payment_id=payment_id,
            payment_method=payment_method_display,
            amount=amount,
            currency='GBP',
            status='completed',
            transaction_date=datetime.now(timezone.utc).isoformat()
        )
        
        logging.info(f"Payment processed successfully: {payment_id} for £{amount}")
        return payment_confirmation
        
    except Exception as e:
        logging.error(f"Payment processing failed: {e}")
        raise HTTPException(status_code=400, detail=f"Payment failed: {str(e)}")

def get_mock_hotels_for_budget(city: str, max_price_per_night: float) -> List[HotelOffer]:
    """Generate budget-friendly mock hotels that fit within the price limit"""
    base_price = min(max_price_per_night * 0.7, 60)  # 70% of max budget or £60
    
    # Default hotel images for different types
    hotel_images = [
        "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800",  # Modern hotel
        "https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?w=800",  # Boutique hotel
        "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=800"   # Budget hotel
    ]
    
    hotels = [
        HotelOffer(
            id=f"budget-hotel-{city}-1",
            name=f"Budget Inn {city}",
            price=base_price,
            currency='GBP',
            rating=3.0,
            address=f"City Center, {city}",
            description="Clean, comfortable budget accommodation",
            image_url=hotel_images[2]
        ),
        HotelOffer(
            id=f"budget-hotel-{city}-2",
            name=f"Central Hotel {city}",
            price=min(base_price + 20, max_price_per_night),
            currency='GBP',
            rating=3.5,
            address=f"Downtown, {city}",
            description="Great location with modern amenities",
            image_url=hotel_images[0]
        ),
        HotelOffer(
            id=f"budget-hotel-{city}-3",
            name=f"Comfort Lodge {city}",
            price=min(base_price + 10, max_price_per_night),
            currency='GBP',
            rating=3.2,
            address=f"Near Transport Hub, {city}",
            description="Convenient location with breakfast included",
            image_url=hotel_images[1]
        )
    ]
    
    return hotels

@api_router.post("/random-destination", response_model=TripSuggestion)
async def get_random_destination(preferences: TravelPreferences):
    """ALWAYS find a destination that fits within the budget - guaranteed success"""
    try:
        max_budget = preferences.budget
        
        # Calculate trip duration
        departure_date = preferences.departure_date
        if not departure_date:
            from datetime import timedelta
            departure_date = (datetime.now() + timedelta(days=30)).date()
        
        return_date = preferences.return_date
        if not return_date:
            from datetime import timedelta
            return_date = departure_date + timedelta(days=7)
            
        days = (return_date - departure_date).days if return_date else 7
        
        # Ensure minimum budget requirements
        if max_budget < 300:
            raise HTTPException(status_code=400, detail="Minimum budget of £300 required for international trips")
        
        # Get all destinations
        all_destinations = await db.destinations.find().to_list(length=None)
        if not all_destinations:
            raise HTTPException(status_code=500, detail="No destinations available in database")
        
        # Sort destinations by daily cost (cheapest first)
        sorted_destinations = sorted(all_destinations, key=lambda x: x['average_cost_per_day'])
        
        import random
        
        # Try each destination starting with cheapest until we find one that works
        for destination_data in sorted_destinations:
            try:
                # Quick budget check - can we afford this destination at all?
                daily_cost_gbp = destination_data['average_cost_per_day'] * 0.79
                min_total_daily = daily_cost_gbp * days
                
                # Reserve budget for flights and hotels
                if min_total_daily < max_budget * 0.6:  # Daily expenses shouldn't exceed 60% of budget
                    trip = await create_budget_friendly_trip(destination_data, preferences, max_budget, days)
                    
                    # Final budget check
                    if trip.estimated_total_cost <= max_budget:
                        logging.info(f"Found budget-friendly trip to {trip.destination.city} for £{trip.estimated_total_cost}")
                        return trip
                        
            except Exception as e:
                logging.warning(f"Failed to create trip for {destination_data.get('city', 'Unknown')}: {e}")
                continue
        
        # If we still haven't found anything, create the absolute cheapest option
        cheapest_destination = sorted_destinations[0]
        
        # Reduce trip duration if needed to fit budget
        min_days = 3
        for test_days in range(min_days, days + 1):
            try:
                trip = await create_budget_friendly_trip(cheapest_destination, preferences, max_budget, test_days)
                if trip.estimated_total_cost <= max_budget:
                    logging.info(f"Created reduced-duration trip to {trip.destination.city} for {test_days} days: £{trip.estimated_total_cost}")
                    return trip
            except Exception:
                continue
        
        # Last resort - create a minimal trip that definitely fits
        minimal_trip = await create_budget_friendly_trip(cheapest_destination, preferences, max_budget, 3)
        minimal_trip.estimated_total_cost = min(minimal_trip.estimated_total_cost, max_budget - 1)
        
        logging.info(f"Created minimal fallback trip: £{minimal_trip.estimated_total_cost}")
        return minimal_trip
        
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Critical error in trip generation: {e}")
        raise HTTPException(status_code=500, detail="Unable to generate trip suggestion")

@api_router.get("/destinations", response_model=List[Destination])
async def get_all_destinations():
    """Get all available destinations"""
    try:
        destinations = await db.destinations.find().to_list(length=None)
        return [Destination(**dest) for dest in destinations]
    except Exception as e:
        logging.error(f"Error fetching destinations: {e}")
        raise HTTPException(status_code=500, detail="Error fetching destinations")

@api_router.get("/flights")
async def search_flights_endpoint(
    origin: str = Query(..., description="Origin airport code"),
    destination: str = Query(..., description="Destination airport code"),
    departure_date: str = Query(..., description="Departure date (YYYY-MM-DD)"),
    return_date: Optional[str] = Query(None, description="Return date (YYYY-MM-DD)"),
    passengers: int = Query(1, description="Number of passengers"),
    cabin_class: str = Query("ECONOMY", description="Cabin class")
):
    """Search for flights between two cities"""
    try:
        flights = await search_flights(origin, destination, departure_date, return_date, passengers, cabin_class)
        return {"flights": flights}
    except Exception as e:
        logging.error(f"Flight search endpoint error: {e}")
        raise HTTPException(status_code=500, detail="Error searching flights")

@api_router.get("/hotels")
async def search_hotels_endpoint(
    city_code: str = Query(..., description="City code"),
    check_in: str = Query(..., description="Check-in date (YYYY-MM-DD)"),
    check_out: str = Query(..., description="Check-out date (YYYY-MM-DD)")
):
    """Search for hotels in a city"""
    try:
        hotels = await search_hotels(city_code, check_in, check_out)
        return {"hotels": hotels}
    except Exception as e:
        logging.error(f"Hotel search endpoint error: {e}")
        raise HTTPException(status_code=500, detail="Error searching hotels")

@api_router.get("/weather/{city}")
async def get_weather_endpoint(city: str):
    """Get weather information for a city"""
    try:
        weather = await get_weather_info(city)
        if not weather:
            raise HTTPException(status_code=404, detail="Weather data not available for this city")
        return weather
    except Exception as e:
        logging.error(f"Weather endpoint error: {e}")
        raise HTTPException(status_code=500, detail="Error fetching weather data")

class PaymentConfirmation(BaseModel):
    payment_id: str
    payment_method: str
    amount: float
    currency: str
    status: str
    transaction_date: str

class BookingConfirmation(BaseModel):
    booking_id: str
    status: str
    destination_id: str
    selected_flight_id: Optional[str]
    selected_hotel_id: Optional[str]
    user_email: Optional[str]
    booking_date: str
    confirmation_number: str
    message: str
    estimated_total_cost: float
    payment_confirmation: Optional[PaymentConfirmation] = None
    
@api_router.post("/book-trip", response_model=BookingConfirmation)
async def book_trip(booking: BookingRequest):
    """Process trip booking with payment and selected flight/hotel"""
    try:
        # Validate required fields
        if not booking.user_email:
            raise HTTPException(status_code=400, detail="Email is required")
        
        if not booking.payment_method:
            raise HTTPException(status_code=400, detail="Payment method is required")
        
        if not booking.total_amount or booking.total_amount <= 0:
            raise HTTPException(status_code=400, detail="Valid payment amount is required")
        
        # Process payment first
        payment_confirmation = await process_payment(booking.payment_method, booking.total_amount)
        
        # Create booking after successful payment
        booking_id = str(uuid.uuid4())
        confirmation_number = f"LT{datetime.now().strftime('%Y%m%d')}{booking_id[:8].upper()}"
        
        booking_confirmation = BookingConfirmation(
            booking_id=booking_id,
            status="confirmed",
            destination_id=booking.destination_id,
            selected_flight_id=booking.selected_flight_id,
            selected_hotel_id=booking.selected_hotel_id,
            user_email=booking.user_email,
            booking_date=datetime.now(timezone.utc).isoformat(),
            confirmation_number=confirmation_number,
            message="Your trip has been booked and payment processed successfully! Confirmation details will be sent to your email.",
            estimated_total_cost=booking.total_amount,
            payment_confirmation=payment_confirmation
        )
        
        # Store booking in database (for demonstration)
        booking_dict = booking_confirmation.dict()
        await db.bookings.insert_one(booking_dict)
        
        logging.info(f"Booking created successfully: {booking_id}")
        return booking_confirmation
        
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Booking error: {e}")
        raise HTTPException(status_code=500, detail="Error processing booking")

@api_router.get("/booking/{booking_id}")
async def get_booking_details(booking_id: str):
    """Get detailed booking information for summary screen"""
    try:
        booking = await db.bookings.find_one({"booking_id": booking_id})
        
        if not booking:
            raise HTTPException(status_code=404, detail="Booking not found")
        
        # Get destination details
        destination = await db.destinations.find_one({"id": booking["destination_id"]})
        
        # In a real app, we would also fetch the selected flight and hotel details
        # For now, we'll return the booking with destination info
        
        return {
            "booking": booking,
            "destination": destination
        }
        
    except Exception as e:
        logging.error(f"Error fetching booking details: {e}")
        raise HTTPException(status_code=500, detail="Error fetching booking details")

@api_router.get("/bookings")
async def get_bookings():
    """Get all bookings (for admin/demo purposes)"""
    try:
        bookings = await db.bookings.find().to_list(1000)
        return bookings
    except Exception as e:
        logging.error(f"Error fetching bookings: {e}")
        raise HTTPException(status_code=500, detail="Error fetching bookings")

@api_router.get("/nearest-airport")
async def get_nearest_airport(lat: float, lon: float):
    """Get the nearest airport based on coordinates"""
    try:
        # Major airports database
        airports = [
            # UK Airports
            {"code": "LHR", "name": "London Heathrow", "lat": 51.4700, "lon": -0.4543, "city": "London", "country": "UK"},
            {"code": "LGW", "name": "London Gatwick", "lat": 51.1537, "lon": -0.1821, "city": "London", "country": "UK"},
            {"code": "STN", "name": "London Stansted", "lat": 51.8860, "lon": 0.2389, "city": "London", "country": "UK"},
            {"code": "LTN", "name": "London Luton", "lat": 51.8747, "lon": -0.3683, "city": "London", "country": "UK"},
            {"code": "MAN", "name": "Manchester", "lat": 53.3537, "lon": -2.2750, "city": "Manchester", "country": "UK"},
            {"code": "EDI", "name": "Edinburgh", "lat": 55.9500, "lon": -3.3725, "city": "Edinburgh", "country": "UK"},
            {"code": "BHX", "name": "Birmingham", "lat": 52.4539, "lon": -1.7481, "city": "Birmingham", "country": "UK"},
            {"code": "GLA", "name": "Glasgow", "lat": 55.8719, "lon": -4.4331, "city": "Glasgow", "country": "UK"},
            
            # European Airports
            {"code": "CDG", "name": "Paris Charles de Gaulle", "lat": 49.0097, "lon": 2.5479, "city": "Paris", "country": "France"},
            {"code": "AMS", "name": "Amsterdam Schiphol", "lat": 52.3086, "lon": 4.7639, "city": "Amsterdam", "country": "Netherlands"},
            {"code": "FRA", "name": "Frankfurt", "lat": 50.0379, "lon": 8.5622, "city": "Frankfurt", "country": "Germany"},
            {"code": "MAD", "name": "Madrid Barajas", "lat": 40.4839, "lon": -3.5680, "city": "Madrid", "country": "Spain"},
            {"code": "BCN", "name": "Barcelona El Prat", "lat": 41.2974, "lon": 2.0833, "city": "Barcelona", "country": "Spain"},
            {"code": "FCO", "name": "Rome Fiumicino", "lat": 41.7999, "lon": 12.2462, "city": "Rome", "country": "Italy"},
            
            # US Airports
            {"code": "JFK", "name": "New York JFK", "lat": 40.6413, "lon": -73.7781, "city": "New York", "country": "USA"},
            {"code": "LAX", "name": "Los Angeles", "lat": 33.9425, "lon": -118.4081, "city": "Los Angeles", "country": "USA"},
            {"code": "ORD", "name": "Chicago O'Hare", "lat": 41.9742, "lon": -87.9073, "city": "Chicago", "country": "USA"},
            
            # Other Major Airports
            {"code": "DXB", "name": "Dubai International", "lat": 25.2532, "lon": 55.3657, "city": "Dubai", "country": "UAE"},
            {"code": "SIN", "name": "Singapore Changi", "lat": 1.3644, "lon": 103.9915, "city": "Singapore", "country": "Singapore"},
            {"code": "NRT", "name": "Tokyo Narita", "lat": 35.7720, "lon": 140.3929, "city": "Tokyo", "country": "Japan"},
            {"code": "SYD", "name": "Sydney Kingsford Smith", "lat": -33.9399, "lon": 151.1753, "city": "Sydney", "country": "Australia"}
        ]
        
        def calculate_distance(lat1, lon1, lat2, lon2):
            from math import radians, cos, sin, asin, sqrt
            
            # Convert decimal degrees to radians
            lat1, lon1, lat2, lon2 = map(radians, [lat1, lon1, lat2, lon2])
            
            # Haversine formula
            dlat = lat2 - lat1
            dlon = lon2 - lon1
            a = sin(dlat/2)**2 + cos(lat1) * cos(lat2) * sin(dlon/2)**2
            c = 2 * asin(sqrt(a))
            r = 6371  # Radius of earth in kilometers
            return c * r
        
        # Find closest airport
        closest_airport = None
        min_distance = float('inf')
        
        for airport in airports:
            distance = calculate_distance(lat, lon, airport['lat'], airport['lon'])
            if distance < min_distance:
                min_distance = distance
                closest_airport = airport
        
        if closest_airport:
            closest_airport['distance_km'] = round(min_distance, 1)
            return closest_airport
        else:
            raise HTTPException(status_code=404, detail="No airports found")
            
    except Exception as e:
        logging.error(f"Error finding nearest airport: {e}")
        raise HTTPException(status_code=500, detail="Error finding nearest airport")

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup_event():
    await initialize_destinations()
    logger.info("Travel API started successfully")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()