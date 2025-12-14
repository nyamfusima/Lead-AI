const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

console.log('Search function started');

interface Business {
  name: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  has_website: boolean;
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('Processing search request');
    
    const url = new URL(req.url);
    const industry = url.searchParams.get('industry');
    const location = url.searchParams.get('location');

    console.log(`Search params - industry: ${industry}, location: ${location}`);

    if (!industry || !location) {
      console.error('Missing required parameters');
      return new Response(
        JSON.stringify({ error: 'Both industry and location parameters are required' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    const apiKey = Deno.env.get('GOOGLE_PLACES_API_KEY');
    if (!apiKey) {
      console.error('Google API key not configured');
      return new Response(
        JSON.stringify({ error: 'Google API key not configured' }),
        { 
          status: 500, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // Step 1: Text Search to find businesses
    console.log('Calling Google Places Text Search API');
    const searchQuery = `${industry} in ${location}`;
    const textSearchUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(searchQuery)}&key=${apiKey}`;
    
    const textSearchResponse = await fetch(textSearchUrl);
    const textSearchData = await textSearchResponse.json();

    console.log(`Text search returned ${textSearchData.results?.length || 0} results`);

    if (textSearchData.status !== 'OK') {
      console.error(`Google API error: ${textSearchData.status}`);
      return new Response(
        JSON.stringify({ 
          error: `Google Places API error: ${textSearchData.status}`,
          details: textSearchData.error_message || 'Unknown error'
        }),
        { 
          status: 500, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // Step 2: Get details for each business
    const businesses: Business[] = [];
    const maxResults = Math.min(textSearchData.results.length, 20); // Limit to 20 results

    console.log(`Fetching details for ${maxResults} businesses`);

    for (let i = 0; i < maxResults; i++) {
      const place = textSearchData.results[i];
      const placeId = place.place_id;

      try {
        console.log(`Fetching details for place ${i + 1}/${maxResults}`);
        const detailsUrl = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=name,formatted_phone_number,formatted_address,website,business_status&key=${apiKey}`;
        
        const detailsResponse = await fetch(detailsUrl);
        const detailsData = await detailsResponse.json();

        if (detailsData.status === 'OK' && detailsData.result) {
          const result = detailsData.result;
          const website = result.website || '';
          
          businesses.push({
            name: result.name || 'Unknown',
            phone: result.formatted_phone_number || 'N/A',
            email: '', // Google Places API doesn't provide email
            website: website,
            address: result.formatted_address || 'N/A',
            has_website: !!website
          });
        }
      } catch (error) {
        console.error(`Error fetching details for place ${placeId}:`, error);
        // Continue with next business
      }
    }

    console.log(`Successfully processed ${businesses.length} businesses`);

    return new Response(
      JSON.stringify({
        count: businesses.length,
        results: businesses
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );

  } catch (error) {
    console.error('Unexpected error:', error);
    return new Response(
      JSON.stringify({ 
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error'
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
