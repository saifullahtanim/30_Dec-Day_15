# EVkap: Master Project Documentation & Software Requirements Specification (SRS)
**Official Title:** *EVkap: A Zone-Based Electric Vehicle Fleet Management and Commute Scheduling System for Residential Societies and University Campuses in Bangladesh*
**Course:** CSE 400 — Capstone Project
**Department & Research Cell:** Department of Computer Science and Engineering — **Green Computing and Communications**
**Institution:** Green University of Bangladesh (GUB)
**Document Version:** 2.0 (Master AI-Ready Blueprint)
**Last Updated:** December 9, 2026
## 1. Project Metadata & Team Registry
| Attribute | Official Record |
|---|---|
| **Supervisor** | **Mr. Md. Rajibul Palas**, Lecturer, Dept. of CSE, Green University of Bangladesh |
| **Team Member 1** | **Md Kawsar Ahmed** (222002131) — Team Leader, Passenger/Driver PWA UI, PO4 Survey & Documentation |
| **Team Member 2** | **Saifulla Tanim** (222002014) — Full-Stack Development, Garage/Community Dashboard & Deployment |
| **Team Member 3** | **Easrat Jahan Afrina** (222002134) — Backend Development, PostgreSQL/RLS, Auth/OTP & APIs |
| **Final Defense Date** | **January 25, 2027** |
| **Thesis Book Submission** | **February 7, 2027** |
| **Primary Pilot Locations** | Niketan Housing Society, Bashundhara R/A, Dhaka University (Secondary targets: Mohakhali DOHS, Mirpur DOHS, Nikunja-2) |
| **System Type** | Multi-Tenant Progressive Web Application (PWA) + Cloud PostgreSQL Backend |
## 2. Executive Summary, Motivation & Verified Real-World Context
### 2.1 Problem Background (Dhaka 2025–2026 Context)
Dhaka’s short-haul neighborhood mobility is dominated by informal battery-powered three-wheelers (e-rickshaws) and emerging localized electric shuttles, with an estimated **1.5 million battery-powered autorickshaws** operating across the capital [P8]. On **October 29–30, 2026**, the Government of Bangladesh promulgated mandatory rules governing low-speed battery-run e-rickshaws in city corporation areas [P1]:
 * **Zone-Locked Neighborhood Operation:** E-rickshaws are legally prohibited from national highways, expressways, and major arterial bus routes, confining operations to internal neighborhood roads across **8 color-coded zones in Dhaka** (4 DNCC, 4 DSCC) with no cross-zone operation [P1, P2].
 * **Digital Asset Registration:** Registered vehicles must meet BUET technical standards, carry QR-coded plates, observe a 5-vehicle-per-NID cap, and—under DNCC’s November 13, 2026 directive—record **vehicle registration number, motor/engine number, chassis number, and battery number** [P1, P3].
 * **Critical Governance Gaps:** Formal driver licensing remains deferred (relying on owner-issued IDs), and the rules omit **passenger fare caps** and **daily garage rental (*joma*)** regulation [P2, P4]. A November 2026 BRAC study found **78.2%** of Dhaka battery-rickshaw drivers rent from garages, earning **Tk 29,000/month** while paying **Tk 10,323/month (38.6%)** in rent—while post-registration garage demands rose to **Tk 800–1,300/day**, fueling fare anarchy [P4, P5].
### 2.2 Verified Operational Failures in Existing Dhaka EV Pilots
 * **Bashundhara R/A Electric Shuttles (Sept 2025):** Authority-run 10–12 seat shuttles cut fares by **60%–80%** (Tk 10–20 vs. Tk 40–50 by rickshaw) across remote Blocks I & K, confirming quiet, green residential viability [P6]. However, the fleet lacks real-time block availability, digital dispatch, and recurring commute booking.
 * **Dhaka University Electric Shuttles (May 2025 – Nov 2026):** Scaled from 4 to **22 shuttles** (**15 operational, 7 damaged** as of Nov 2026) [P7]. Documented failures include: (1) **unauthorized outsiders** boarding and displacing students; (2) drivers **skipping inner residential hall stops** once full; and (3) shuttles **sitting idle waiting for 100% seat occupancy**, causing long wait times [P7].
### 2.3 Core Project Goal & Smart City Alignment
**EVkap** transforms chaotic, informal community micro-transit into a regulated, predictable, and inclusive digital mobility ecosystem. It aligns with *