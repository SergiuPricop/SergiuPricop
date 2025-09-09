import requests
import sys
from datetime import datetime, date, timedelta
import json

class LuckyTripAPITester:
    def __init__(self, base_url="https://luckytravel-app.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0

    def run_test(self, name, method, endpoint, expected_status, data=None, params=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=30)

            print(f"   Status Code: {response.status_code}")
            
            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    if isinstance(response_data, list):
                        print(f"   Response: List with {len(response_data)} items")
                    elif isinstance(response_data, dict):
                        print(f"   Response keys: {list(response_data.keys())}")
                    return True, response_data
                except:
                    print(f"   Response: {response.text[:200]}...")
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                print(f"   Error: {response.text[:200]}...")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_destinations_endpoint(self):
        """Test /api/destinations endpoint"""
        success, response = self.run_test(
            "Get All Destinations",
            "GET",
            "destinations",
            200
        )
        
        if success and isinstance(response, list):
            print(f"   Found {len(response)} destinations")
            if len(response) >= 8:
                print("   ✅ Expected 8 destinations found")
                # Print first destination details
                if response:
                    dest = response[0]
                    print(f"   Sample destination: {dest.get('city', 'N/A')}, {dest.get('country', 'N/A')}")
            else:
                print(f"   ⚠️  Expected 8 destinations, found {len(response)}")
        
        return success

    def test_random_destination_endpoint(self):
        """Test /api/random-destination endpoint with sample data"""
        # Use future date for departure
        departure_date = (datetime.now() + timedelta(days=30)).strftime('%Y-%m-%d')
        return_date = (datetime.now() + timedelta(days=37)).strftime('%Y-%m-%d')
        
        test_data = {
            "budget": 3000,
            "departure_date": departure_date,
            "return_date": return_date,
            "origin": "JFK",
            "passengers": 1,
            "cabin_class": "ECONOMY",
            "trip_type": "ROUND_TRIP"
        }
        
        print(f"   Test data: Budget=${test_data['budget']}, Origin={test_data['origin']}, Departure={departure_date}")
        
        success, response = self.run_test(
            "Get Random Destination",
            "POST",
            "random-destination",
            200,
            data=test_data
        )
        
        if success and isinstance(response, dict):
            # Check response structure
            expected_keys = ['destination', 'flights', 'hotels', 'weather', 'estimated_total_cost', 'days_available']
            found_keys = list(response.keys())
            
            print(f"   Response structure check:")
            for key in expected_keys:
                if key in found_keys:
                    print(f"   ✅ {key}: Present")
                    if key == 'destination' and response[key]:
                        dest = response[key]
                        print(f"      Destination: {dest.get('city')}, {dest.get('country')}")
                    elif key == 'flights' and response[key]:
                        print(f"      Flights: {len(response[key])} offers found")
                    elif key == 'hotels' and response[key]:
                        print(f"      Hotels: {len(response[key])} offers found")
                    elif key == 'weather' and response[key]:
                        weather = response[key]
                        print(f"      Weather: {weather.get('temperature')}°C, {weather.get('description')}")
                    elif key == 'estimated_total_cost':
                        print(f"      Total Cost: ${response[key]}")
                else:
                    print(f"   ❌ {key}: Missing")
            
            # Check if Amadeus integration worked (flights and hotels)
            if response.get('flights'):
                print(f"   🛫 Amadeus Flight Integration: SUCCESS ({len(response['flights'])} flights)")
            else:
                print(f"   ⚠️  Amadeus Flight Integration: No flights returned")
                
            if response.get('hotels'):
                print(f"   🏨 Amadeus Hotel Integration: SUCCESS ({len(response['hotels'])} hotels)")
            else:
                print(f"   ⚠️  Amadeus Hotel Integration: No hotels returned")
        
        return success

    def test_flights_endpoint(self):
        """Test /api/flights endpoint"""
        departure_date = (datetime.now() + timedelta(days=30)).strftime('%Y-%m-%d')
        
        params = {
            'origin': 'JFK',
            'destination': 'CDG',
            'departure_date': departure_date,
            'passengers': 1,
            'cabin_class': 'ECONOMY'
        }
        
        success, response = self.run_test(
            "Search Flights",
            "GET",
            "flights",
            200,
            params=params
        )
        
        if success and 'flights' in response:
            flights = response['flights']
            print(f"   Found {len(flights)} flight offers")
            if flights:
                flight = flights[0]
                print(f"   Sample flight: {flight.get('airline')} - ${flight.get('price')}")
        
        return success

    def test_hotels_endpoint(self):
        """Test /api/hotels endpoint"""
        check_in = (datetime.now() + timedelta(days=30)).strftime('%Y-%m-%d')
        check_out = (datetime.now() + timedelta(days=33)).strftime('%Y-%m-%d')
        
        params = {
            'city_code': 'PAR',  # Paris
            'check_in': check_in,
            'check_out': check_out
        }
        
        success, response = self.run_test(
            "Search Hotels",
            "GET",
            "hotels",
            200,
            params=params
        )
        
        if success and 'hotels' in response:
            hotels = response['hotels']
            print(f"   Found {len(hotels)} hotel offers")
            if hotels:
                hotel = hotels[0]
                print(f"   Sample hotel: {hotel.get('name')} - ${hotel.get('price')}")
        
        return success

    def test_weather_endpoint(self):
        """Test /api/weather/{city} endpoint"""
        success, response = self.run_test(
            "Get Weather Info",
            "GET",
            "weather/Paris",
            200
        )
        
        if success and isinstance(response, dict):
            print(f"   Weather: {response.get('temperature')}°C, {response.get('description')}")
            print(f"   Humidity: {response.get('humidity')}%, Wind: {response.get('wind_speed')} km/h")
        
        return success

    def test_invalid_endpoints(self):
        """Test error handling"""
        print(f"\n🔍 Testing Error Handling...")
        
        # Test invalid random destination request
        invalid_data = {
            "budget": -100,  # Invalid budget
            "departure_date": "2020-01-01",  # Past date
            "origin": "INVALID",
            "passengers": 0
        }
        
        success, response = self.run_test(
            "Invalid Random Destination Request",
            "POST",
            "random-destination",
            422  # Validation error expected
        )
        
        # Test non-existent weather city
        success2, response2 = self.run_test(
            "Non-existent Weather City",
            "GET",
            "weather/NonExistentCity",
            404
        )
        
        return success or success2  # At least one should handle errors properly

def main():
    print("🚀 Starting LuckyTrip API Testing...")
    print("=" * 60)
    
    tester = LuckyTripAPITester()
    
    # Run all tests
    tests = [
        ("Destinations Endpoint", tester.test_destinations_endpoint),
        ("Random Destination Endpoint (Core Feature)", tester.test_random_destination_endpoint),
        ("Flights Endpoint", tester.test_flights_endpoint),
        ("Hotels Endpoint", tester.test_hotels_endpoint),
        ("Weather Endpoint", tester.test_weather_endpoint),
        ("Error Handling", tester.test_invalid_endpoints)
    ]
    
    print(f"\n📋 Running {len(tests)} test categories...")
    
    for test_name, test_func in tests:
        print(f"\n{'='*20} {test_name} {'='*20}")
        try:
            test_func()
        except Exception as e:
            print(f"❌ Test category failed with exception: {str(e)}")
    
    # Print final results
    print(f"\n{'='*60}")
    print(f"📊 FINAL RESULTS")
    print(f"{'='*60}")
    print(f"Tests Run: {tester.tests_run}")
    print(f"Tests Passed: {tester.tests_passed}")
    print(f"Success Rate: {(tester.tests_passed/tester.tests_run*100):.1f}%" if tester.tests_run > 0 else "No tests run")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed! Backend is working correctly.")
        return 0
    else:
        print(f"⚠️  {tester.tests_run - tester.tests_passed} tests failed. Check the issues above.")
        return 1

if __name__ == "__main__":
    sys.exit(main())