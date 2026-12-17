# AutoReach Implementation Guide - Next Steps

**Purpose:** This guide walks through integrating the new UI components and completing the remaining work.

---

## Quick Start: Integrating New Components

### Step 1: Update the Landing Page (Index.tsx)

The landing page should showcase the new hero and search section. Update `src/pages/Index.tsx`:

```tsx
import { useState } from "react";
import Hero from "@/components/Hero";
import PremiumSearchSection from "@/components/PremiumSearchSection";
import SearchForm from "@/components/SearchForm";
import { useToast } from "@/hooks/use-toast";
import { API_URL } from "@/lib/api";

const Index = () => {
  const [leads, setLeads] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleSearch = async (industry: string, location: string) => {
    setIsLoading(true);
    try {
      const url = `${API_URL}/search?industry=${encodeURIComponent(industry)}&location=${encodeURIComponent(location)}&limit=40`;
      const res = await fetch(url, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer mock-user",
        },
      });

      if (!res.ok) throw new Error("Search failed");
      const data = await res.json();
      
      // Transform results...
      setLeads(data.results);
      toast({ title: "✅ Found " + data.count + " businesses" });
    } catch (error) {
      toast({
        title: "❌ Search failed",
        description: "Could not reach the backend",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div>
      <Hero />
      <PremiumSearchSection 
        onSearch={handleSearch} 
        isLoading={isLoading} 
      />
      {/* Add more sections below: features, pricing, FAQ, etc. */}
    </div>
  );
};

export default Index;
```

### Step 2: Update the Dashboard (Dashboard.tsx)

Update `src/pages/Dashboard.tsx` to use the new layout and tabs:

```tsx
import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import {
  OverviewTab,
  DiscoverTab,
  ProspectsTab,
  AnalyticsTab,
} from "@/components/DashboardTabs";

type TabType = "overview" | "discover" | "prospects" | "analytics" | "settings" | "help";

const Dashboard = () => {
  const [searchParams] = useSearchParams();
  const [currentTab, setCurrentTab] = useState<TabType>("overview");

  useEffect(() => {
    const tab = searchParams.get("tab") as TabType;
    if (tab && ["overview", "discover", "prospects", "analytics", "settings", "help"].includes(tab)) {
      setCurrentTab(tab);
    }
  }, [searchParams]);

  return (
    <DashboardLayout currentTab={currentTab}>
      {currentTab === "overview" && <OverviewTab />}
      {currentTab === "discover" && <DiscoverTab />}
      {currentTab === "prospects" && <ProspectsTab />}
      {currentTab === "analytics" && <AnalyticsTab />}
      {currentTab === "settings" && <div>Settings coming soon</div>}
      {currentTab === "help" && <div>Help center coming soon</div>}
    </DashboardLayout>
  );
};

export default Dashboard;
```

---

## Backend Implementation Checklist

### 1. Prospect Management Endpoints

Add these endpoints to `backend/routers/prospects.py`:

```python
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, update
from ..auth import verify_jwt
from ..schemas import ProspectSchema, ProspectResponse

router = APIRouter()

def get_current_user(authorization: str = Header(None)):
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing Authorization")
    token = authorization.split(" ")[1]
    payload = verify_jwt(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    return payload

# Save a prospect
@router.post("/prospects", response_model=ProspectResponse)
async def create_prospect(
    prospect: ProspectSchema,
    _user: dict = Depends(get_current_user),
):
    # Insert into Supabase leads table
    # Return the created prospect
    pass

# List user's prospects
@router.get("/prospects")
async def list_prospects(
    status: str = Query(None),
    _user: dict = Depends(get_current_user),
):
    # Query Supabase leads table filtered by user_id
    # Optionally filter by status
    pass

# Get prospect details
@router.get("/prospects/{prospect_id}")
async def get_prospect(
    prospect_id: str,
    _user: dict = Depends(get_current_user),
):
    # Return prospect with enrichment data, activity history
    pass

# Update prospect
@router.put("/prospects/{prospect_id}")
async def update_prospect(
    prospect_id: str,
    update: dict,
    _user: dict = Depends(get_current_user),
):
    # Update status, notes, etc.
    pass

# Delete prospect
@router.delete("/prospects/{prospect_id}")
async def delete_prospect(
    prospect_id: str,
    _user: dict = Depends(get_current_user),
):
    # Remove from Supabase
    pass
```

### 2. Activity Logging Endpoints

Add `backend/routers/activities.py`:

```python
from fastapi import APIRouter, Depends, HTTPException

router = APIRouter()

@router.post("/activities")
async def log_activity(
    prospect_id: str,
    activity_type: str,  # call, email, whatsapp, note
    description: str,
    _user: dict = Depends(get_current_user),
):
    # Log to activities table
    # activity_type: 'call', 'email', 'whatsapp', 'note'
    pass

@router.get("/activities")
async def list_activities(
    prospect_id: str = None,
    _user: dict = Depends(get_current_user),
):
    # Return activity history
    pass
```

### 3. Claude AI Integration

Update `backend/services/script_generator.py`:

```python
from openai import OpenAI
import os

def generate_outreach_script(
    business_name: str,
    industry: str,
    service_type: str,
    tone: str = "professional",
) -> str:
    """Generate a personalized outreach script using Claude."""
    
    client = OpenAI(api_key=os.environ.get("CLAUDE_API_KEY"))
    
    prompt = f"""
    Write a personalized 2-3 sentence WhatsApp outreach message for a {industry} business.
    
    Business: {business_name}
    Service to offer: {service_type}
    Tone: {tone}
    
    Keep it short, friendly, and action-oriented.
    """
    
    response = client.messages.create(
        model="claude-3-sonnet-20240229",
        max_tokens=200,
        messages=[{"role": "user", "content": prompt}]
    )
    
    return response.content[0].text
```

---

## Database Migration Checklist

### 1. Create Outreach History Table

Create `supabase/migrations/0004_outreach_history.sql`:

```sql
-- Outreach history table for tracking all contact attempts
create table if not exists public.outreach_history (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  prospect_id   uuid not null references public.leads(id) on delete cascade,
  method        text not null,  -- 'whatsapp', 'email', 'call', 'other'
  message       text,
  status        text not null default 'sent',  -- 'sent', 'read', 'replied', 'failed'
  sent_at       timestamptz not null default now(),
  replied_at    timestamptz,
  created_at    timestamptz not null default now()
);

create index if not exists outreach_history_user_id on public.outreach_history (user_id);
create index if not exists outreach_history_prospect_id on public.outreach_history (prospect_id);

-- RLS policies
alter table public.outreach_history enable row level security;

drop policy if exists outreach_history_select_own on public.outreach_history;
create policy outreach_history_select_own on public.outreach_history
  for select using (auth.uid() = user_id);

drop policy if exists outreach_history_insert_own on public.outreach_history;
create policy outreach_history_insert_own on public.outreach_history
  for insert with check (auth.uid() = user_id);
```

### 2. Create Activities Table

Create `supabase/migrations/0005_activities.sql`:

```sql
create type public.activity_type as enum ('call', 'email', 'whatsapp', 'note', 'meeting');

create table if not exists public.activities (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  prospect_id   uuid not null references public.leads(id) on delete cascade,
  type          public.activity_type not null,
  title         text,
  description   text,
  scheduled_at  timestamptz,
  completed_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists activities_user_id on public.activities (user_id);
create index if not exists activities_prospect_id on public.activities (prospect_id);
create index if not exists activities_scheduled_at on public.activities (scheduled_at);

alter table public.activities enable row level security;

drop policy if exists activities_select_own on public.activities;
create policy activities_select_own on public.activities
  for select using (auth.uid() = user_id);

drop policy if exists activities_insert_own on public.activities;
create policy activities_insert_own on public.activities
  for insert with check (auth.uid() = user_id);

drop policy if exists activities_update_own on public.activities;
create policy activities_update_own on public.activities
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
```

---

## UI Polish Checklist

- [ ] Add loading skeletons to prospect lists
- [ ] Add proper error messages and retry buttons
- [ ] Add empty state illustrations/messages
- [ ] Add confirmation dialogs for delete actions
- [ ] Add success/error toast notifications
- [ ] Add keyboard shortcuts (e.g., Cmd+K for search)
- [ ] Add accessibility labels and ARIA attributes
- [ ] Test on mobile, tablet, and desktop
- [ ] Test dark mode on all new components
- [ ] Optimize chart performance with large datasets

---

## Testing Strategy

### Unit Tests
```bash
npm test  # Run Vitest tests
```

### Manual Testing Checklist
- [ ] Sign in flow works
- [ ] Search returns results
- [ ] Prospect cards display correctly
- [ ] Tab switching works via URL params
- [ ] Sidebar collapses on mobile
- [ ] Charts render with data
- [ ] Forms validate inputs
- [ ] Buttons have proper loading states

### Integration Testing
- [ ] Frontend communicates with backend
- [ ] Prospects save to Supabase
- [ ] Status updates persist
- [ ] Real-time data refresh works

---

## Deployment Steps

1. **Test locally:**
   ```bash
   npm run dev
   # Backend runs on http://localhost:8001
   # Frontend runs on http://localhost:8080
   ```

2. **Build for production:**
   ```bash
   npm run build
   ```

3. **Deploy to Vercel:**
   ```bash
   vercel deploy
   ```

4. **Verify deployment:**
   - Check landing page loads
   - Check dashboard authenticates
   - Check search works against live API

---

## Priority Order for Next Sprint

### High Priority (Do First)
1. ✅ Integrate new components into pages
2. ⚠️ Implement prospect CRUD endpoints
3. ⚠️ Create outreach_history table
4. ⚠️ Update dashboard to fetch real data
5. ⚠️ Add loading states and error handling

### Medium Priority (Do After)
1. Implement activities logging
2. Create activities table
3. Add follow-up scheduling
4. Implement Claude script generation
5. Add business detail page

### Low Priority (Do Later)
1. Advanced analytics
2. Settings page
3. Help/documentation
4. API rate limiting
5. Performance optimization

---

## Common Issues & Solutions

### Issue: Components not rendering?
**Solution:** Check that all imports are correct and component exports are working.

### Issue: Search not returning results?
**Solution:** Verify GOOGLE_PLACES_API_KEY is set in backend .env and API is enabled.

### Issue: Data not persisting?
**Solution:** Check that Supabase credentials are correct and RLS policies allow access.

### Issue: Styling not applying?
**Solution:** Ensure Tailwind CSS build process completes (`npm run build`).

---

## Support & Questions

Refer to:
- **CODEBASE_AUDIT.md** - Understanding the codebase
- **REDESIGN_SUMMARY.md** - What was implemented
- **README.md** - Setup and running the project

---

**Last Updated:** December 6, 2024  
**Next Phase Start:** Integration into existing pages
