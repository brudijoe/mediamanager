# Phase 3: Refactoring Strategy - Artist Manager

## 🎯 Goal
Refactor artist-manager.tsx (1793 lines) into smaller, maintainable components.

## ⚡ Strategy: Incremental Extraction

### Why This Approach?
- ✅ No breaking changes during refactoring
- ✅ Each extracted component is independently testable
- ✅ Can revert at any point
- ✅ Code review is easier (small chunks)
- ✅ Risk is minimized

### Implementation Order

#### Phase 3a: Extract Dialog Components (LOW RISK)
1. **ArtistFormDialog** → `src/routes/artists/components/artist/artist-form-dialog.tsx`
2. **DeleteArtistDialog** → `src/routes/artists/components/artist/delete-artist-dialog.tsx`
3. **MemberFormDialog** → `src/routes/artists/components/member/member-form-dialog.tsx`
4. **DeleteMemberDialog** → `src/routes/artists/components/member/delete-member-dialog.tsx`
5. **YouTubeChannelFormDialog** → `src/routes/artists/components/youtube-channel/channel-form-dialog.tsx`
6. **DeleteYouTubeChannelDialog** → `src/routes/artists/components/youtube-channel/delete-channel-dialog.tsx`

**Expected Size after extraction:** Each ~100-150 lines

#### Phase 3b: Extract Table/Display Components (MEDIUM RISK)
1. **ArtistVideosTable** → `src/routes/artists/components/videos/artist-videos-table.tsx`
2. **VideoHighlightDialog** → `src/routes/artists/components/videos/video-highlight-dialog.tsx`
3. Create **ArtistList** component → `src/routes/artists/components/artist/artist-list.tsx`

**Expected Size:** 200-400 lines each

#### Phase 3c: Extract Business Logic Hooks (MEDIUM-HIGH RISK)
1. Create **useArtistManager** hook to manage artist state
2. Create **useMemberManager** hook to manage member state
3. Create **useYouTubeChannelManager** hook to manage channel state

#### Phase 3d: Create New ArtistManager Wrapper (LOW RISK)
Orchestrate all components in a clean structure.

---

## Current File Structure

```
src/pages/
└── artist-manager.tsx                  (1793 lines - MONOLITH)
```

## Target File Structure (Phase 3)

```
src/routes/artists/
├── artists-page.tsx                    (Wrapper - low complexity)
└── components/
    ├── artist-manager.tsx              (Refactored - orchestration)
    ├── artist/
    │   ├── artist-form-dialog.tsx      (~120 lines)
    │   ├── delete-artist-dialog.tsx    (~90 lines)
    │   └── artist-list.tsx             (~200 lines)
    ├── member/
    │   ├── member-form-dialog.tsx      (~150 lines)
    │   └── delete-member-dialog.tsx    (~80 lines)
    ├── youtube-channel/
    │   ├── channel-form-dialog.tsx     (~100 lines)
    │   └── delete-channel-dialog.tsx   (~80 lines)
    └── videos/
        ├── artist-videos-table.tsx     (~400 lines)
        ├── video-highlight-dialog.tsx  (~180 lines)
        ├── delete-video-button.tsx     (~50 lines)
        └── delete-highlight-button.tsx (~60 lines)
```

**Result:** No single file > 400 lines, each with single responsibility.

---

## Implementation Timeline

### Checkpoint 1: Dialogs (Phase 3a)
- [ ] Extract all 6 dialog components
- [ ] Update artist-manager.tsx to import from new files
- [ ] Run tests - should all pass
- [ ] Git commit: "refactor: extract dialog components"

### Checkpoint 2: Tables & Complex UI (Phase 3b)
- [ ] Extract ArtistVideosTable
- [ ] Extract VideoHighlightDialog
- [ ] Update artist-manager.tsx
- [ ] Run tests
- [ ] Git commit: "refactor: extract video components"

### Checkpoint 3: Business Logic (Phase 3c)
- [ ] Create useArtistManager hook
- [ ] Create useMemberManager hook
- [ ] Create useYouTubeChannelManager hook
- [ ] Update artist-manager.tsx
- [ ] Run tests
- [ ] Git commit: "refactor: extract business logic hooks"

### Checkpoint 4: Final Refactor (Phase 3d)
- [ ] Reorganize artist-manager.tsx around new hooks
- [ ] Simplify logic by using hooks
- [ ] Final cleanup
- [ ] Run all tests
- [ ] Git commit: "refactor: complete artist-manager refactoring"

---

## Success Criteria

After Phase 3:
- [x] No file > 400 lines
- [x] Each component has clear single responsibility
- [x] All tests passing
- [x] Junior dev can understand each file
- [x] No breaking changes
- [x] Easier to extend (Phase 4: Music)

---

## Risk Mitigation

1. **Keep old artist-manager.tsx** until all components extracted
2. **Run tests after each checkpoint**
3. **Use git commits** to track progress
4. **Code review** at each checkpoint
5. **Keep imports consistent**

---

## Example: ArtistFormDialog Extraction

```typescript
// Before: In artist-manager.tsx (mixed with 1700+ other lines)
function ArtistFormDialog({ artist, isPending, error, onSave }) {
  // ... 85 lines of code
}

// After: In components/artist/artist-form-dialog.tsx (isolated)
export function ArtistFormDialog({ artist, isPending, error, onSave }) {
  // ... same 85 lines (but focused in own file)
}

// In artist-manager.tsx (cleaner)
import { ArtistFormDialog } from "./components/artist/artist-form-dialog";
```

**Benefits:**
- Easy to test: `artist-form-dialog.test.tsx`
- Easy to find: specific directory
- Easy to maintain: doesn't see other 1700 lines
- Easy to reuse: can import in other components

---

## Starting Phase 3a Now...
