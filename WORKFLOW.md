# INCEPTA — System Workflows

## 1. Certificate Issuance, Approval & Verification

```mermaid
flowchart TD
    A[Certificate Issuer / Superadmin] -->|Upload Template| B[events.certificate_templates]
    A -->|Select Teams or Volunteers| C[Submit Issuance Batch]
    C --> D[events.certificate_requests\nstatus: pending_approval]
    D -->|Superadmin + Bulk Password| E{Approve or Reject}
    E -->|Reject| F[status: rejected]
    E -->|Approve| G[status: approved]
    G -->|Email Approved E-Certificates| H[POST /api/events/:id/send-certificates]
    H -->|Skip if certificateEmailSentAt set| I[buildPersonalizedCertificate]
    I -->|Name + 8-digit ID + QR Code| J[Send Thankful Email via SMTP]
    J -->|Scan QR or Enter 8-digit ID| K[/verify Page]
    K -->|GET /api/verify| L[Display Participant, Team & Certificate]
```

## 2. Volunteer Registration & Certificate Flow

```mermaid
flowchart LR
    V[Volunteer] -->|/volunteer-register| R[POST /api/volunteers/register]
    R --> DB1[events.rounds.volunteerRegistrations]
    R --> DB2[Supabase: volunteer_certificate_intake]
    DB1 & DB2 --> CI[Certificate Issuer Dashboard\nGET /api/certificates/volunteer-intake]
    CI -->|Select Volunteers & Template| SA[Superadmin Approval]
    SA -->|Approved| MAIL[Dispatch Volunteer E-Certificates]
```

## 3. Feedback & Persistence Flow

```mermaid
flowchart LR
    P[Participant] -->|/feedback\nAll ratings & comments required| F[POST /api/feedback]
    F --> S[Supabase: public.feedbacks]
    F --> GS[Google Sheets Webhook]
```
