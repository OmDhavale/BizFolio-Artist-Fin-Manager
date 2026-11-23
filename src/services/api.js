
// API Service for BizFolio - Mandal Portal
// Connects to one fixed production backend

const API_BASE_URL = 'https://art-finance-management.onrender.com/api';

const INQUIRIES_STORAGE_KEY = 'mandal_portal_inquiries';

export const apiService = {

  // Get the fixed API base URL
  getBaseUrl() {
    return API_BASE_URL;
  },

  // Get all Murtikars from the backend
  async getMurtikars() {
    // const controller = new AbortController();

    // const timeoutId = setTimeout(() => {
    //   controller.abort();
    // }, 30000);

    try {
      const response = await fetch(
        `${API_BASE_URL}/portal/murtikars`,
        {
          method: 'GET',
          // signal: controller.signal,
          headers: {
            Accept: 'application/json'
          },
          cache: 'no-store'
        }
      );

      if (!response.ok) {
        throw new Error(
          `API request failed with status ${response.status}`
        );
      }

      const json = await response.json();

      const murtikars = Array.isArray(json)
        ? json
        : json?.data;

      if (!Array.isArray(murtikars)) {
        throw new Error('Invalid API response format');
      }

      console.log(
        `BizFolio: Successfully loaded ${murtikars.length} Murtikars`
      );

      return {
        success: true,
        data: murtikars,
        isRealTime: true,
        sourceUrl: API_BASE_URL,
        timestamp: new Date().toLocaleTimeString(),
        error: null
      };

    } catch (error) {
      console.error('BizFolio Murtikar API Error:', error);

      return {
        success: false,
        data: [],
        isRealTime: false,
        sourceUrl: API_BASE_URL,
        timestamp: new Date().toLocaleTimeString(),
        error: error.name === 'AbortError'
          ? 'Backend request timed out. Please try again.'
          : error.message
      };

    } 
    // finally {
    //   clearTimeout(timeoutId);
    // }
  },

  // Get Murtikar by ID
  async getMurtikarById(id) {
    const result = await this.getMurtikars();

    return result.data.find(
      m => m.id === id || m._id === id
    ) || null;
  },

  // Submit inquiry from a Mandal
  async submitInquiry(inquiryData) {
    const newInquiry = {
      id: 'inq-' + Date.now(),
      createdAt: new Date().toISOString(),
      status: 'Received',
      ...inquiryData
    };

    // Store inquiry locally
    try {
      const existing = this.getStoredInquiries();
      const updated = [newInquiry, ...existing];

      localStorage.setItem(
        INQUIRIES_STORAGE_KEY,
        JSON.stringify(updated)
      );
    } catch (error) {
      console.warn('LocalStorage save error:', error);
    }

    // Submit inquiry to the fixed backend
    try {
      const response = await fetch(
        `${API_BASE_URL}/inquiries`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json'
          },
          body: JSON.stringify(newInquiry)
        }
      );

      if (!response.ok) {
        console.warn(
          'Backend inquiry submission failed:',
          response.status
        );
      }

    } catch (error) {
      console.warn('Inquiry backend connection error:', error);
    }

    return {
      success: true,
      inquiry: newInquiry
    };
  },

  // Get stored inquiries
  getStoredInquiries() {
    try {
      const data = localStorage.getItem(INQUIRIES_STORAGE_KEY);

      return data ? JSON.parse(data) : [];

    } catch {
      return [];
    }
  },

  // Aggregate year-wise analytics across Murtikars
  getAggregatedYearlyStats(murtikarsList = []) {
    const list = murtikarsList;
    const yearMap = {};

    list.forEach(murtikar => {
      if (
        murtikar.yearlyBookings &&
        Array.isArray(murtikar.yearlyBookings)
      ) {
        murtikar.yearlyBookings.forEach(yb => {
          if (!yearMap[yb.year]) {
            yearMap[yb.year] = {
              year: yb.year,
              totalBookings: 0,
              totalCapacity: 0,
              workshopsReporting: 0,
              ecoClayBookings: 0
            };
          }

          yearMap[yb.year].totalBookings += (
            yb.bookings || 0
          );

          yearMap[yb.year].totalCapacity += (
            yb.capacity || (yb.bookings + 5)
          );

          yearMap[yb.year].workshopsReporting += 1;

          if (murtikar.ecoCertified) {
            yearMap[yb.year].ecoClayBookings += Math.round(
              (yb.bookings || 0) * 0.65
            );
          }
        });
      }
    });

    return Object.values(yearMap).sort(
      (a, b) => b.year - a.year
    );
  }
};
