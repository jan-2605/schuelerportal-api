import axios, { type AxiosRequestConfig, type AxiosResponse, type AxiosInstance } from "axios";
import { wrapper } from "axios-cookiejar-support";
import { CookieJar } from "tough-cookie";

export type SchoolInfo = {
  key: string;
  value: string;
};
export type Termin = {
  id: number;
  title: string;
  startDate: Date;
  endDate: Date;
  allDay: boolean;
  location: string;
  description: string;
};
export type Schulaufgabe = {
  id: number;
  title: string;
  date: Date;
};
type SchülerPortalApiClientConfig = {
  short: string;
  email: string;
  password: string;
};
export type Vertretung = {
  klasse: string;
  date: Date;
  period: number;
  originalTeacher: string | null;
  substituteTeacher: string | null;
  originalClass: string;
  substituteClass: string | null;
  room: string | null;
  reason: string | null;
  note: string | null;
};
export type Stunde = {
  period: number;
  subject: string;
  teacher: string | null;
  room: string;
};
export type Stundenplan = {
  day: "monday" | "tuesday" | "wednesday" | "thursday" | "friday";
  lessons: Stunde[];
};
/** Time for the start and beginning of a lesson */
export type Zeittafel = {
  period: number;
  from: string;
  to: string;
};
export type Mitteilung = {
  date: Date;
  content: string;
}


//Types for HTTP Responses
type RawStundenplanEntry = { day: number; hour: number; uf: string; room: string };
type RawZeittafelResponse = { zeittafel: { hour: number; value: string; name: string }[] };
type RawTermin = {
  start: string;
  end: string;
  all_day: boolean;
  title: string;
  location: string | null;
  description: string | null;
};
type RawSchulaufgabe = { id: number; klasse: string; fach: string; date: string; typ: string };

type RawKalenderResponse = {
  calendar: RawTermin[];
  leistungsnachweise: { schulaufgaben: RawSchulaufgabe[]; ex_temporalen: unknown[] };
  absenzen: unknown[];
};
type RawVertretung = {
  date: string;              // JSON kennt kein Date, die API liefert einen String
  hour: number;
  class: string;
  uf: string;
  vertr_uf: string | null;
  room: string | null;
  reason: string | null;
  text: string | null;
  abs_teacher: string;
  vertr_teacher: string | null;
};
type RawVertretungsplanResponse = {
  data: RawVertretung[];
  mitteilungen: {
    date: string;
    text: string
  }[]
};


// =========
/** gives you a new SchülerPortalApiClient instance */
async function getSchülerportalClient(
  config: SchülerPortalApiClientConfig
): Promise<InstanceType<typeof SchülerPortalApiClient>> {
  const apiclient = new SchülerPortalApiClient(config);
  await apiclient.login();
  return apiclient;
}
class SchülerPortalApiClient {
  jar: CookieJar;
  client: AxiosInstance;
  short: string = "";
  email: string = "";
  password: string = "";
  csrf: string = "";
  
  constructor(config: SchülerPortalApiClientConfig) {
    this.short = config.short;
    this.email = config.email;
    this.password = config.password;
    this.jar = new CookieJar();
    this.client = wrapper(axios.create({ jar: this.jar, withCredentials: true, } as any) as any) as AxiosInstance;
  }

  private get baseUrl() {
    return `https://api.schueler.schule-infoportal.de/${this.short}`;
  }

  /**
   * Refreshes the csrf-Token for the specified URL
   */
  private async refreshCsrf(url: string) {
    const cookies = await this.jar.getCookies(url);
    const target = cookies.find((c) => c.key === "XSRF-TOKEN");
    if (target) this.csrf = target.value;
  }

  /**
   * A Function, that makes an HHTP request and refreshes the csrf-Token before and after the request.
   * @param method "GET" or "POST" requests
   * @param url url for the request
   * @param headers headers in the request, additional to the default ones
   * @param body Data included in the request body
   * @param extra 
   * @returns 
   */
  async makeRequest(
    method: "GET" | "POST",
    url: string,
    headers?: Record<string, string>,
    body?: unknown,
    extra?: AxiosRequestConfig
  ): Promise<AxiosResponse> {
    await this.refreshCsrf(url); // vor dem Request
    try {
      return await this.client.request({
        method,
        url,
        data: body,
        headers: {
          "Accept": "application/json",
          "Content-Type": "application/json",
          "Origin": "https://schueler.schule-infoportal.de",
          "Referer": "https://schueler.schule-infoportal.de/",
          "X-XSRF-TOKEN": decodeURIComponent(this.csrf),
          ...headers,
        },
        ...extra,
      });
    } finally {
      await this.refreshCsrf(url);
    }
  }

  /**
   * Login
   * @returns The Status code of the request
   */
  async login() {
    await this.client.get(`${this.baseUrl}/api/school`);
    const res = await this.makeRequest(
      "POST",
      `${this.baseUrl}/login`,
      undefined,
      { email: this.email, password: this.password },
      { maxRedirects: 0, validateStatus: (s) => s < 400 } // 2xx und 3xx okay
    );
    return res.status;
  }

  /**
   * Relogs the user, if the session expires.
   */
  async reLog() {
    await this.jar.removeAllCookies();
    this.csrf = "";
    await this.login();
  }

  /**
   * Makes GET request and checks, if it is still authenticated. Otherwise it relogs and tries again.
   * @param url 
   * @returns The data of the GET request
   */
  private async authedGet<T>(url: string): Promise<T> {
  try {
    return (await this.makeRequest("GET", url)).data;
  } catch (e) {
    if (axios.isAxiosError(e) && [401, 419].includes(e.response?.status ?? 0)) {
      await this.reLog();
      return (await this.makeRequest("GET", url)).data;
    }
    throw e;
  }
}

  /** get school infos as key value json array */
  async getSchoolInfos(): Promise<SchoolInfo[]> {
    const data = await this.makeRequest("GET", `${this.baseUrl}/api/school`);
    //Filtering junk out
    const unwantedKeys = ["test_period", "\x00*\x00ignoreMissing","\x00*\x00exceptKeys","\x00*\x00onlyKeys","addres2"];

    const schoolInfos: SchoolInfo[] = Object.entries(data.data)
      .filter(([key]) => !unwantedKeys.includes(key))
      .map(([key, value]) => ({
        key,
        value: value !== null && value !== undefined ? String(value) : ""
      }));

    return schoolInfos;
  }

  /**
   * Gives the Stundenplan for the logged in user
   * @returns The Stundneplan in an array with it`s day and lessons
   */
  async getStundenplan(): Promise<Stundenplan[]> {
    const data = await this.authedGet<{ data: RawStundenplanEntry[] }>(
      `${this.baseUrl}/api/stundenplan`
    );

    const dayMap: Record<number, Stundenplan["day"]> = {
      0: "monday", 1: "tuesday", 2: "wednesday", 3: "thursday", 4: "friday",
    };

    return Object.entries(dayMap).map(([dayIndex, dayName]) => ({
      day: dayName,
      lessons: data.data
        .filter((entry) => entry.day === Number(dayIndex))
        .map((entry) => ({
          period: entry.hour,
          subject: entry.uf,
          teacher: "",
          room: entry.room,
        })),
    }))
  }

  /**
   * Gives the Zeittafel for the logged in user
   * @returns The Zeittafel in an array with it`s periods and times
   */
  async getZeittafel(): Promise<Zeittafel[]>{
    const data = await this.authedGet<RawZeittafelResponse>(`${this.baseUrl}/api/stundenplan`);

    return data.zeittafel.map((z) => {
    const [from, to] = z.value.split(" - ");
    return { period: z.hour, from, to };
  });
  }

  async getTermine(): Promise<Termin[]> {
    const data = await this.authedGet<RawKalenderResponse>(`${this.baseUrl}/api/termine`);

    return data.calendar.map((t) => {
      const startDate = this.parseApiDate(t.start);
      let endDate = this.parseApiDate(t.end);
      if (endDate < startDate) endDate = startDate;

      return {
        id: this.getIdFromTitle(`${t.title}${t.start}`),
        title: t.title.trim(),
        startDate,
        endDate,
        allDay: t.all_day,
        location: t.location ?? "",
        description: t.description ?? "",
      };
    });
  }

  async getSchulaufgabenplan(): Promise<Schulaufgabe[]> {
    const data = await this.authedGet<RawKalenderResponse>(`${this.baseUrl}/api/termine`);

    return data.leistungsnachweise.schulaufgaben.map((s) => ({
      id: s.id,
      title: `${s.fach} (${s.klasse})`,
      date: new Date(`${s.date}T00:00:00`),
    }));
  }


  /** get substitutions */
  async getVertretungsplan(): Promise<Vertretung[]> {
    const data = await this.authedGet<RawVertretungsplanResponse>(`${this.baseUrl}/api/vertretungsplan`);

    return data.data.map((s) => ({
      klasse: s.class,
      date: this.stringToDate(s.date),
      period: s.hour,
      originalTeacher: s.abs_teacher,
      substituteTeacher: s.vertr_teacher,
      originalClass: s.uf,
      substituteClass: s.vertr_uf,
      room: s.room,
      reason: s.reason,
      note: s.text,
    }));
  }  

  async getMitteilungen(): Promise<Mitteilung[]> {
    const data = await this.authedGet<RawVertretungsplanResponse>(`${this.baseUrl}/api/vertretungsplan`);

    return data.mitteilungen.map((s) => ({
      date: this.stringToDate(s.date),
      content: s.text,
    }))
  }

  private getIdFromTitle(title: string): number {
    let hash = 5381;
    for (let i = 0; i < title.length; i++) {
      hash = (hash * 33) ^ title.charCodeAt(i); // Multipliziere den Hash und XOR mit dem aktuellen Zeichen
    }
    return hash >>> 0; // Umwandlung in eine positive Ganzzahl
  }

  private parseApiDate(s: string): Date {
    return new Date(s.replace(" ", "T"));
  }

  private stringToDate(s: string): Date {
    const [year, month, day] = s.split("-").map(Number);
    return new Date(year, month - 1, day)
  }
}
// =========
export { SchülerPortalApiClient, getSchülerportalClient };
