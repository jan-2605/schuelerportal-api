# Schülerportal API Client 📚


This library is an unofficial API client for the [Schülerportal](https://schueler.schule-infoportal.de) system. It retrieves the available portal data in a raw, structured format without additional processing.


## Features 🌟


-  **Login**: Securely log in to the Schülerportal system

-  **Automated relog**: Automatically relogs the user after method call, if the session expired

-  **School Information**: Fetch various details about the school

-  **Announcements**: Get Annoncements from your school

-  **Calendar**: Retrieve school events and schedules

-  **Exam Schedules**: Get the dates of upcoming exams

-  **Substitute Plan**: Check for changes of the timetable

-  **Timetable**: Retrive the Timetable

- **Lesson Length Table**: A List with the lengh of each period



## Installation 💻


```bash

npm install schuelerportal-api

```


## Usage 🚀

### Initializing the Client


```typescript

import { getSchülerportalClient } from  "schuelerportal-api";

  

const  client = await  getSchülerportalClient({

short:  "schoolcode",

email:  "your_email",

password:  "your_password",

});

```


## Available Methods🪧
  

#### Get School Information 


```typescript

const  schoolInfo[] = await  client.getSchoolInfos();

```
#### Get School Calendar (Termine) 

```typescript

const  events[] = await  client.getTermine();

```  
#### Get exam schedule 

```typescript

const  examSchedule[] = await  client.getSchulaufgabenplan();

``` 
#### Get Timetable 

```typescript

const  timetable[] = await  client.getStundenplan();

```
#### Get period length table (Zeittafel) 

```typescript

const  periodLength[] = await  client.getZeittafel();

```
#### Get substitute plan 

```typescript

const  substitutePlan[] = await  client.getVertretungsplan();

```
#### Get Announcements 

```typescript

const  announcements[] = await  client.getMitteilungen();

```


## Types 📝

The library includes all the (useful) TypeScript Interfaces for personal use in your project

| Type | Description |
|-|-|
| `SchoolInfo` | A single school information entry. |
| `Termin` | A calendar event from the portal. |
| `Schulaufgabe` | A single  upcoming exam or assessment. |
| `Stunde` | A single lesson in a timetable. |
| `Stundenplan` | Lessons scheduled for one weekday. |
| `Zeittafel` | Start and end time of a lesson. |
| `Vertretung` | A single substitution, cancellation, or timetable change. |
| `Mitteilung` | A announcement from the substitution plan. |