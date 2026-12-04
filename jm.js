/** @type {import('./_venera_.js')} */

class JM extends ComicSource {
    // Note: The fields which are marked as [Optional] should be removed if not used

    // name of the source
    name = "禁漫天堂"

    // unique id of the source
    key = "jm"

    version = "1.4.4"

    minAppVersion = "1.5.0"

    static jmVersion = "2.1.14"

    static jmPkgName = "com.example.app"

    // update url
    url = "https://cdn.jsdelivr.net/gh/ArturiaSR/Venera-Next-sources@jm-v1.4.4/jm.js"

    dailyCheckInInProgress = false

    activeAutoDomain = null

    routeTestPromise = null

    static fallbackServers = [
        "www.cdngwc.net",
        "www.cdngwc.club",
        "www.cdnutc.cc",
        "www.cdnutc.club",
    ];

    static apiDomains = [
        "www.cdngwc.net",
        "www.cdngwc.club",
        "www.cdnutc.cc",
        "www.cdnutc.club",
    ];

    static imageUrl = "https://cdn-msp.jmdanjonproxy.vip"

    static ua = "Mozilla/5.0 (Linux; Android 10; K; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36"

    get ua() {
        return JM.ua;
    }

    getAvailableDomains() {
        return (JM.apiDomains && JM.apiDomains.length > 0) ? JM.apiDomains : JM.fallbackServers;
    }

    getCurrentDomain() {
        const domains = this.getAvailableDomains();
        const setting = this.loadSetting('apiDomain') || 'auto';

        // If user explicitly applied a route from the speed test dialog, honor it until apiDomain setting changes
        const overrideFor = this.loadData('overrideForSetting');
        const overrideDomain = this.loadData('overrideDomain');
        if (overrideDomain && overrideFor === setting && domains.includes(overrideDomain)) {
            return overrideDomain;
        }

        if (setting === 'auto') {
            if (this.activeAutoDomain && domains.includes(this.activeAutoDomain)) {
                return this.activeAutoDomain;
            }
            const savedBest = this.loadData('bestApiDomain');
            if (savedBest && domains.includes(savedBest)) {
                this.activeAutoDomain = savedBest;
                return savedBest;
            }
            return domains[0];
        }

        let rawIndex = parseInt(setting);
        let index = (!isNaN(rawIndex) && rawIndex > 0) ? rawIndex - 1 : 0;
        if (index < 0 || index >= domains.length) {
            index = 0;
        }
        return domains[index];
    }

    applySelectedDomain(domain, isManualOverride = false) {
        if (!domain) return;
        this.activeAutoDomain = domain;
        this.saveData('bestApiDomain', domain);
        if (isManualOverride) {
            const setting = this.loadSetting('apiDomain') || 'auto';
            this.saveData('overrideDomain', domain);
            this.saveData('overrideForSetting', setting);
        }
    }

    get baseUrl() {
        return `https://${this.getCurrentDomain()}`;
    }

    get imageUrl() {
        return JM.imageUrl
    }

    overwriteApiDomains(domains) {
        if (domains && domains.length > 0) JM.apiDomains = domains
    }

    overwriteImgUrl(url) {
        if (url && url.length > 0) JM.imageUrl = url
    }

    isNum(str) {
        return /^\d+$/.test(str)
    }

    sleep(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }

    fitToRow(list, max = 28) {
        if (!list || list.length === 0) return [];
        let count = Math.min(list.length, max);
        let rows = Math.floor(count / 4);
        return list.slice(0, Math.max(rows * 4, 4));
    }

    stripHtml(html) {
        if (!html) return "";
        return html.replace(/<[^>]*>/g, '').trim();
    }

    get baseHeaders() {
        return {
            "Accept": "*/*",
            "Accept-Encoding": "gzip, deflate, br, zstd",
            "Accept-Language": "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7",
            "Connection": "keep-alive",
            "Origin": "https://localhost",
            "Referer": "https://localhost/",
            "Sec-Fetch-Dest": "empty",
            "Sec-Fetch-Mode": "cors",
            "Sec-Fetch-Site": "cross-site",
            "X-Requested-With": JM.jmPkgName,
        }
    }

    getApiHeaders(time) {
        const jmAuthKey = "18comicAPPContent"
        let token = Convert.md5(Convert.encodeUtf8(`${time}${jmAuthKey}`))

        return {
            ...this.baseHeaders,
            "Authorization": "Bearer",
            "Sec-Fetch-Storage-Access": "active",
            "token": Convert.hexEncode(token),
            "tokenparam": `${time},${JM.jmVersion}`,
            "User-Agent": this.ua,
        }
    }

    getImgHeaders() {
        return {
            "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
            "Accept-Encoding": "gzip, deflate, br, zstd",
            "Accept-Language": "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7",
            "Connection": "keep-alive",
            "Referer": "https://localhost/",
            "Sec-Fetch-Dest": "image",
            "Sec-Fetch-Mode": "no-cors",
            "Sec-Fetch-Site": "cross-site",
            "Sec-Fetch-Storage-Access": "active",
            "User-Agent": this.ua,
            "X-Requested-With": JM.jmPkgName,
        }
    }

    getCoverUrl(id) {
        return `${this.imageUrl}/media/albums/${id}_3x4.jpg`
    }

    getImageUrl(id, imageName) {
        return `${this.imageUrl}/media/photos/${id}/${imageName}`
    }

    getAvatarUrl(imageName) {
        return `${this.imageUrl}/media/users/${imageName}`
    }

    async init() {
        if (this.loadSetting('refreshDomainsOnStart')) {
            try {
                await this.refreshApiDomains(false);
            } catch (error) {}
        }

        const setting = this.loadSetting('apiDomain') || 'auto';
        const autoSelect = this.loadSetting('autoSelectDomainOnStart') !== false;
        if (autoSelect && setting === 'auto') {
            try {
                const best = await this.testApiDomains(false);
                if (best && best.imgHost) {
                    this.overwriteImgUrl(best.imgHost);
                    return;
                }
            } catch (error) {}
        }

        try {
            await this.refreshImgUrl(false);
        } catch (error) {}
    }

    /**
     * Probe a single API domain for BOTH basic API (/setting) and chapter image availability (/chapter).
     * Filters out "half-broken" routes that return 200 on /setting but empty images:[] on /chapter.
     * @param domain {string}
     * @returns {Promise<{domain: string, okCount: number, rounds: number, settingOk: boolean, chapterOk: boolean, avgMs: number, lastStatus: number|string, imgHost: string|null}>}
     */
    async probeDomain(domain) {
        const imgIndex = this.loadSetting('imageStream') || '1';
        const kJmSecret = "185Hcomic3PAPP7R";
        const probeChapterId = "422866";

        const probeOnce = async (path, validator) => {
            const maxAttempts = 3;
            for (let attempt = 0; attempt < maxAttempts; attempt++) {
                if (attempt > 0) {
                    await this.sleep(200);
                }
                const start = Date.now();
                const time = Math.floor(start / 1000);
                const url = `https://${domain}${path}`;
                try {
                    const res = await Promise.race([
                        Network.get(url, this.getApiHeaders(time)),
                        this.sleep(6000).then(() => { throw new Error("TIMEOUT"); })
                    ]);
                    const elapsed = Date.now() - start;
                    if (res.status === 200) {
                        const json = JSON.parse(res.body);
                        if (typeof json.data === 'string') {
                            const decrypted = this.convertData(json.data, `${time}${kJmSecret}`);
                            const parsed = JSON.parse(decrypted);
                            const check = validator(parsed);
                            if (check.ok) {
                                return { ok: true, elapsed: elapsed, status: 200, extra: check.extra };
                            }
                            return { ok: false, elapsed: elapsed, status: check.reason || "EMPTY", extra: null };
                        }
                        return { ok: false, elapsed: elapsed, status: "EMPTY_DATA", extra: null };
                    }
                    if (!this.isRetryableStatus(res.status) || attempt === maxAttempts - 1) {
                        return { ok: false, elapsed: elapsed, status: res.status, extra: null };
                    }
                } catch (err) {
                    const status = (err && err.message === "TIMEOUT") ? "TIMEOUT" : "ERR";
                    if (attempt === maxAttempts - 1) {
                        return { ok: false, elapsed: 99999, status: status, extra: null };
                    }
                }
            }
            return { ok: false, elapsed: 99999, status: "ERR", extra: null };
        };

        const [settingRes, chapterRes] = await Promise.all([
            probeOnce(`/setting?app_img_shunt=${imgIndex}&express=`, (parsed) => ({
                ok: Boolean(parsed && typeof parsed === 'object'),
                extra: parsed && parsed["img_host"] ? parsed["img_host"] : null,
            })),
            probeOnce(`/chapter?id=${probeChapterId}`, (parsed) => ({
                ok: Boolean(parsed && Array.isArray(parsed.images) && parsed.images.length > 0),
                reason: "NO_IMAGES",
            })),
        ]);

        let okCount = (settingRes.ok ? 1 : 0) + (chapterRes.ok ? 1 : 0);
        let totalMs = (settingRes.ok ? settingRes.elapsed : 0) + (chapterRes.ok ? chapterRes.elapsed : 0);
        let lastStatus = !chapterRes.ok ? chapterRes.status : settingRes.status;

        return {
            domain: domain,
            okCount: okCount,
            rounds: 2,
            settingOk: settingRes.ok,
            chapterOk: chapterRes.ok,
            avgMs: okCount > 0 ? Math.round(totalMs / okCount) : 99999,
            lastStatus: lastStatus,
            imgHost: settingRes.extra || null,
        };
    }

    /**
     * Test all candidate API domains and pick the healthiest/fastest one.
     * @param interactive {boolean} - true when triggered manually from source settings
     */
    async testApiDomains(interactive = false) {
        if (!interactive && this.routeTestPromise) {
            return this.routeTestPromise;
        }

        const runTest = async () => {
            let cancelled = false;
            let loadingId = null;

            if (interactive) {
                loadingId = UI.showLoading(() => {
                    cancelled = true;
                    UI.showMessage(this.translate("Route test cancelled"));
                });
            }

            try {
                const domains = this.getAvailableDomains();
                const results = await Promise.all(
                    domains.map((domain, idx) =>
                        this.probeDomain(domain).then((r) => ({ ...r, index: idx + 1 }))
                    )
                );

                if (cancelled) return null;

                // Prioritize routes where chapter images actually load (chapterOk), then total okCount, then latency
                const ranked = [...results].sort((a, b) => {
                    if (a.chapterOk !== b.chapterOk) return a.chapterOk ? -1 : 1;
                    if (b.okCount !== a.okCount) return b.okCount - a.okCount;
                    return a.avgMs - b.avgMs;
                });

                const best = ranked.length > 0 && ranked[0].okCount > 0 ? ranked[0] : null;

                if (!interactive) {
                    if (best) {
                        this.applySelectedDomain(best.domain, false);
                    }
                    return best;
                }

                if (loadingId !== null) {
                    UI.cancelLoading(loadingId);
                    loadingId = null;
                }

                const currentDomain = this.getCurrentDomain();
                let report = "";
                for (let r of results) {
                    const isBest = best && best.domain === r.domain;
                    let statusText = "";
                    if (r.settingOk && r.chapterOk) {
                        statusText = `${this.translate("Healthy")} | ${r.avgMs}ms`;
                    } else if (r.settingOk && !r.chapterOk) {
                        statusText = `${this.translate("Chapter Empty")} (${r.lastStatus}) | ${r.avgMs}ms`;
                    } else if (r.chapterOk) {
                        statusText = `${this.translate("Unstable")} (${r.okCount}/${r.rounds}) | ${r.avgMs}ms`;
                    } else {
                        statusText = `${this.translate("Unavailable")} (${r.lastStatus})`;
                    }
                    report += `${this.translate("Route")}${r.index}: ${r.domain}${isBest ? ` ★${this.translate("Recommended")}` : ""}\n${statusText}\n\n`;
                }
                report += `${this.translate("Current Route")}: ${currentDomain}`;

                const actions = [
                    {
                        text: this.translate("Close"),
                        callback: () => {}
                    },
                    {
                        text: this.translate("Choose Route"),
                        callback: async () => {
                            const optionLabels = results.map((r) => {
                                let tag = `${r.lastStatus}`;
                                if (r.settingOk && r.chapterOk) {
                                    tag = `${this.translate("Healthy")} ${r.avgMs}ms`;
                                } else if (r.settingOk && !r.chapterOk) {
                                    tag = this.translate("Chapter Empty");
                                }
                                return `${r.domain} (${tag})`;
                            });
                            const curIdx = Math.max(0, results.findIndex((r) => r.domain === currentDomain));
                            const picked = await UI.showSelectDialog(
                                this.translate("Choose Route"),
                                optionLabels,
                                curIdx
                            );
                            if (picked !== null && picked >= 0 && picked < results.length) {
                                const target = results[picked];
                                this.applySelectedDomain(target.domain, true);
                                if (target.imgHost) {
                                    this.overwriteImgUrl(target.imgHost);
                                } else {
                                    this.refreshImgUrl(false).catch(() => {});
                                }
                                UI.showMessage(`${this.translate("Switched to")}: ${target.domain}`);
                            }
                        }
                    }
                ];

                if (best) {
                    actions.push({
                        text: this.translate("Apply Best"),
                        style: "filled",
                        callback: () => {
                            this.applySelectedDomain(best.domain, true);
                            if (best.imgHost) {
                                this.overwriteImgUrl(best.imgHost);
                            } else {
                                this.refreshImgUrl(false).catch(() => {});
                            }
                            UI.showMessage(`${this.translate("Switched to")}: ${best.domain}`);
                        }
                    });
                }

                UI.showDialog(
                    this.translate("Route Test Result"),
                    report,
                    actions
                );

                return best;
            } finally {
                if (loadingId !== null) {
                    UI.cancelLoading(loadingId);
                }
            }
        };

        if (!interactive) {
            this.routeTestPromise = runTest().finally(() => {
                this.routeTestPromise = null;
            });
            return this.routeTestPromise;
        }

        return runTest();
    }

    /**
     *
     * @param showConfirmDialog {boolean}
     */
    async refreshApiDomains(showConfirmDialog) {
        let url = "https://rup4a04-c02.tos-cn-hongkong.bytepluses.com/newsvr-2025.txt"
        let domainSecret = "diosfjckwpqpdfjkvnqQjsik"
        let title = ""
        let message = ""
        let servers = []
        let domains = []
        let res = null;
        try {
            res = await fetch(url, { headers: this.baseHeaders });
        } catch (error) {
            res = null;
        }
        if (res && res.status === 200) {
            try {
                let data = this.convertData(await res.text(), domainSecret)
                let json = JSON.parse(data)
                if (json["Server"]) {
                    title = "Update Success"
                    message = "\n"
                    servers = json["Server"].slice(0, 4)
                }
            } catch (error) {
                servers = []
            }
        }
        if (servers.length === 0) {
            title = "Update Failed"
            message = `Using built-in domains:\n\n`
            servers = JM.fallbackServers
        }
        for (let i = 0; i < servers.length; i++) {
            message = message + `線路${i + 1}:  ${servers[i]}\n\n`
            domains.push(servers[i])
        }
        if (showConfirmDialog) {
            UI.showDialog(
                title,
                message,
                [
                    {
                        text: "Cancel",
                        callback: () => {}
                    },
                    {
                        text: "Apply",
                        callback: async () => {
                            this.overwriteApiDomains(domains)
                            if ((this.loadSetting('apiDomain') || 'auto') === 'auto') {
                                await this.testApiDomains(true)
                            } else {
                                await this.refreshImgUrl(true)
                            }
                        }
                    }
                ]
            )
        } else {
            this.overwriteApiDomains(domains)
        }
    }

    /**
     *
     * @param showMessage {boolean}
     */
    async refreshImgUrl(showMessage) {
        let index = this.loadSetting('imageStream') || '1'
        let res = await this.get(
            `${this.baseUrl}/setting?app_img_shunt=${index}&express=`
        )
        let setting = JSON.parse(res)
        if (setting["img_host"]) {
            if (showMessage) {
                UI.showMessage(`Image Stream ${index}:\n${setting["img_host"]}`)
            }
            this.overwriteImgUrl(setting["img_host"])
        }
    }

    /**
     *
     * @param comic {object}
     * @returns {Comic}
     */
    parseComic(comic) {
        let id = comic.id.toString()
        let author = comic.author ?? ""
        let title = comic.name ?? ""
        let description = comic.description ?? ""
        let cover = this.getCoverUrl(id)
        let tags = []
        if (comic["category"] && comic["category"]["title"]) {
            tags.push(comic["category"]["title"])
        }
        if (comic["category_sub"] && comic["category_sub"]["title"]) {
            tags.push(comic["category_sub"]["title"])
        }
        return new Comic({
            id: id,
            title: title,
            subTitle: author,
            cover: cover,
            tags: tags,
            description: description
        })
    }

    /**
     *
     * @param input {string}
     * @param secret {string}
     * @returns {string}
     */
    convertData(input, secret) {  
        let key = Convert.encodeUtf8(Convert.hexEncode(Convert.md5(Convert.encodeUtf8(secret))))
        let data = Convert.decodeBase64(input)
        let decrypted = Convert.decryptAesEcb(data, key)
        let res = Convert.decodeUtf8(decrypted)
        let start = 0
        while (start < res.length && res[start] !== '{' && res[start] !== '[') {
            start++
        }
        let end = res.length - 1
        while(end > start && res[end] !== '}' && res[end] !== ']') {
            end--
        }
        return res.substring(start, end + 1)
    }

    isRetryableStatus(status) {
        return status === 500 || status === 502 || status === 503 || status === 504 || status === 429;
    }

    scheduleAutoCheckIn(path) {
        if (!this.loadSetting("dailyCheckInTask") || this.dailyCheckInInProgress || !this.isLogged) {
            return;
        }
        if (
            path.startsWith('/login') ||
            path.startsWith('/setting') ||
            path.startsWith('/daily')
        ) {
            return;
        }
        const uid = this.loadData("uid");
        if (!uid) return;
        const lastCheckInDate = this.loadData("lastCheckInDate");
        const today = new Date().toLocaleDateString('zh-CN');
        if (lastCheckInDate && lastCheckInDate === today) return;

        this.dailyCheckIn(true).catch(() => {});
    }

    /**
     * Unified request helper with 5xx same-domain retry and multi-route failover.
     * @param method {'GET' | 'POST'}
     * @param url {string}
     * @param body {string | null}
     * @param allowFailover {boolean}
     * @returns {Promise<string>}
     */
    async request(method, url, body = null, allowFailover = true) {
        const kJmSecret = "185Hcomic3PAPP7R";
        const match = url.match(/^https?:\/\/([^/]+)(\/.*)?$/);
        const primaryDomain = match ? match[1] : this.getCurrentDomain();
        const path = match ? (match[2] || "/") : url;

        const allDomains = this.getAvailableDomains();
        const candidateDomains = [primaryDomain];
        if (allowFailover) {
            for (let d of allDomains) {
                if (d && !candidateDomains.includes(d)) {
                    candidateDomains.push(d);
                }
            }
        }

        let lastError = null;
        let lastStatus = 0;

        for (let dIdx = 0; dIdx < candidateDomains.length; dIdx++) {
            const domain = candidateDomains[dIdx];
            const isPrimary = dIdx === 0;
            // Retry more times on the primary domain first to preserve login cookies
            const maxAttempts = isPrimary ? 3 : 2;
            const targetUrl = `https://${domain}${path}`;

            for (let attempt = 0; attempt < maxAttempts; attempt++) {
                if (attempt > 0) {
                    await this.sleep(250 * attempt);
                }

                const time = Math.floor(Date.now() / 1000);
                const headers = method === 'POST'
                    ? { ...this.getApiHeaders(time), "Content-Type": "application/x-www-form-urlencoded" }
                    : this.getApiHeaders(time);

                let res;
                try {
                    res = method === 'POST'
                        ? await Network.post(targetUrl, headers, body)
                        : await Network.get(targetUrl, headers);
                } catch (netErr) {
                    lastError = netErr;
                    continue;
                }

                lastStatus = res.status;

                if (res.status === 200) {
                    let json;
                    try {
                        json = JSON.parse(res.body);
                    } catch (parseErr) {
                        lastError = parseErr;
                        continue;
                    }

                    let data = json.data;
                    if (typeof data === 'string') {
                        const decoded = this.convertData(data, `${time}${kJmSecret}`);
                        if (!isPrimary) {
                            // Failover succeeded on a healthier route
                            this.applySelectedDomain(domain, false);
                        }
                        this.scheduleAutoCheckIn(path);
                        return decoded;
                    }

                    // Some endpoints (e.g. /daily_chk when not eligible) return {"code":200,"data":[]}
                    if (Array.isArray(data) && data.length === 0) {
                        return "{}";
                    }

                    throw json.errorMsg || json.msg || 'Invalid Data';
                }

                if (res.status === 401) {
                    let message = null;
                    try {
                        let json = JSON.parse(res.body);
                        message = json.errorMsg;
                    } catch (e) {}

                    if (message === "請先登入會員" && this.isLogged) {
                        if (!isPrimary) {
                            // Failover route is reachable; switch to it before triggering auto re-login
                            this.applySelectedDomain(domain, false);
                        }
                        throw 'Login expired';
                    }
                    throw message ?? ('Invalid Status Code: ' + res.status);
                }

                if (this.isRetryableStatus(res.status)) {
                    lastError = `Invalid Status Code: ${res.status}`;
                    continue;
                }

                if (res.status === 403) {
                    lastError = `线路暂时不可用 (403)，请在源设置中点击「测试并优选线路」切换健康线路`;
                    break;
                }

                throw 'Invalid Status Code: ' + res.status;
            }
        }

        if (lastStatus === 403 || this.isRetryableStatus(lastStatus)) {
            throw `线路暂时不可用 (${lastStatus})，请在源设置中点击「测试并优选线路」或刷新域名列表`;
        }
        throw lastError ? String(lastError) : 'Network Request Failed';
    }

    /**
     *
     * @param url {string}
     * @returns {Promise<string>}
     */
    async get(url) {
        return this.request('GET', url, null, true);
    }

    async post(url, body, allowFailover = false) {
        return this.request('POST', url, body, allowFailover);
    }

    async dailyCheckIn(isTask = false) {
        if (this.dailyCheckInInProgress) return
        this.dailyCheckInInProgress = true
        const throwError = (msg) => {
            if (!isTask) {
                UI.showMessage(msg)
            }
            throw msg
        }
        try {
            const lastCheckInDate = this.loadData("lastCheckInDate")
            const today = new Date().toLocaleDateString('zh-CN')
            if (lastCheckInDate && lastCheckInDate === today) {
                if (isTask) return
                throwError("Already checked in today")
            }
            if (!this.isLogged) {
                if (isTask) return
                throwError("Please login to check-in")
            }
            const uid = this.loadData("uid")
            if (!uid) {
                if (isTask) return
                throwError("Invalid uid, please login again")
            }
            const checkRecordRes = await this.get(`${this.baseUrl}/daily?user_id=${uid}`)
            const checkRecord = JSON.parse(checkRecordRes)
            if (!('daily_id' in checkRecord)) {
                if (isTask) return
                throwError("Invalid daily_id, check-in failed")
            }
            const daily_id = checkRecord.daily_id
            const checkResultRes = await this.post(`${this.baseUrl}/daily_chk`, `user_id=${uid}&daily_id=${daily_id}`)
            const checkResult = JSON.parse(checkResultRes)
            if (!checkResult || !checkResult.msg) {
                if (isTask) return
                throwError("Check-in failed, please re-login or try again later")
            }
            if (!isTask) {
                UI.showMessage(checkResult.msg)
            }
            this.saveData("lastCheckInDate", today)
        } finally {
            this.dailyCheckInInProgress = false
        }
    }

    // [Optional] account related
    account = {
        /**
         * [Optional] login with account and password, return any value to indicate success
         * @param account {string}
         * @param pwd {string}
         * @returns {Promise<any>}
         */
        login: async (account, pwd) => {
            let res = await this.post(
                `${this.baseUrl}/login`,
                `username=${encodeURIComponent(account)}&password=${encodeURIComponent(pwd)}`,
                true
            )
            let json = JSON.parse(res)
            if (json.status === "fail" || json.errorMsg) {
                throw json.errorMsg || json.msg || "登录失败：账号或密码错误"
            }
            if (json.uid) {
                this.saveData("uid", json.uid)
            }
            return "ok"
        },

        /**
         * logout function, clear account related data
         */
        logout: () => {
            this.deleteData("uid");
            this.deleteData("lastCheckInDate");
            const domainSet = new Set([...this.getAvailableDomains(), ...JM.fallbackServers]);
            for (let url of domainSet) {
                Network.deleteCookies(url)
                Network.deleteCookies(`https://${url}`)
            }
        },

        // {string?} - register url
        registerWebsite: null
    }

    // explore page list
    explore = [
        {
            // title of the page.
            // title is used to identify the page, it should be unique
            title: "禁漫天堂",

            /// multiPartPage or multiPageComicList or mixed
            type: "multiPartPage",

            /**
             * load function
             * @param page {number | null} - page number, null for `singlePageWithMultiPart` type
             * @returns {{}}
             * - for `multiPartPage` type, return [{title: string, comics: Comic[], viewMore: string?}]
             * - for `multiPageComicList` type, for each page(1-based), return {comics: Comic[], maxPage: number}
             * - for `mixed` type, use param `page` as index. for each index(0-based), return {data: [], maxPage: number?}, data is an array contains Comic[] or {title: string, comics: Comic[], viewMore: string?}
             */
            load: async (page) => {
                let res = await this.get(`${this.baseUrl}/promote?page=0`)
                let result = []

                for(let e of JSON.parse(res)) {
                    let title = e["title"]
                    let type = e.type
                    let id = e.id.toString()
                    if (type === 'category_id') {
                        id = e.slug
                    }
                    if (['library', 'novels'].includes(type)) {
                        continue
                    }
                    let parsedComics = (e.content || []).map((item) => this.parseComic(item))
                    let comics = this.fitToRow(parsedComics, 28)
                    result.push({
                        title: e.title,
                        comics: comics,
                        viewMore: `category:${title}@${id}`
                    })
                }

                return result
            },
        }
    ]

    // categories
    category = {
        /// title of the category page, used to identify the page, it should be unique
        title: "禁漫天堂",
        parts: [
            {
                name: "每週必看",
                type: "fixed",
                categories: ["每週必看"],
                itemType: "category",
            },
            {
                name: "成人A漫",
                type: "fixed",
                categories: ["最新A漫", "同人", "單本", "短篇", "其他類", "韓漫", "美漫", "Cosplay", "3D", "禁漫漢化組"],
                itemType: "category",
                categoryParams: [
                    "0",
                    "doujin",
                    "single",
                    "short",
                    "another",
                    "hanman",
                    "meiman",
                    "another_cosplay",
                    "3D",
                    "禁漫漢化組"
                ],
            },
            {
                name: "主題A漫",
                type: "fixed",
                categories: [
                    '無修正',
                    '劇情向',
                    '青年漫',
                    '校服',
                    '純愛',
                    '人妻',
                    '教師',
                    '百合',
                    'Yaoi',
                    '性轉',
                    'NTR',
                    '女裝',
                    '癡女',
                    '全彩',
                    '女性向',
                    '完結',
                    '禁漫漢化組'
                ],
                itemType: "search",
            },
            {
                name: "角色扮演",
                type: "fixed",
                categories: [
                    '御姐',
                    '熟女',
                    '巨乳',
                    '貧乳',
                    '女性支配',
                    '教師',
                    '女僕',
                    '護士',
                    '泳裝',
                    '眼鏡',
                    '連褲襪',
                    '其他制服',
                    '兔女郎'
                ],
                itemType: "search",
            },
            {
                name: "特殊PLAY",
                type: "fixed",
                categories: [
                    '群交',
                    '足交',
                    '束縛',
                    '肛交',
                    '阿黑顏',
                    '藥物',
                    '扶他',
                    '調教',
                    '野外露出',
                    '催眠',
                    '自慰',
                    '觸手',
                    '獸交',
                    '亞人',
                    '怪物女孩',
                    '皮物',
                    'ryona',
                    '騎大車'
                ],
                itemType: "search",
            },
            {
                name: "其他題材",
                type: "fixed",
                categories: ['CG', '重口', '獵奇', '非H', '血腥暴力', '站長推薦'],
                itemType: "search",
            },
        ],
        // enable ranking page
        enableRankingPage: true,
    }

    /// category comic loading related
    categoryComics = {
        /**
         * load comics of a category
         * @param category {string} - category name
         * @param param {string?} - category param
         * @param options {string[]} - options from optionList
         * @param page {number} - page number
         * @returns {Promise<{comics: Comic[], maxPage: number}>}
         */
        load: async (category, param, options, page) => {
            if (category !== "每週必看") {
                param ??= category
                param = encodeURIComponent(param)
                let order = (options && options[0]) ? options[0] : "mr"
                let res = await this.get(`${this.baseUrl}/categories/filter?o=${order}&c=${param}&page=${page}`)
                let data = JSON.parse(res)
                let total = Number(data.total) || 0
                let calculatedMax = Math.ceil(total / 80)
                let maxPage = !isNaN(calculatedMax) && calculatedMax > 0 ? calculatedMax : 1
                let comics = (data.content || []).map((e) => this.parseComic(e))
                return {
                    comics: comics,
                    maxPage: maxPage
                }
            } else {
                let opt0 = (options && options[0]) ? options[0] : "0"
                let opt1 = (options && options[1]) ? options[1] : "manga"
                let res = await this.get(`${this.baseUrl}/week/filter?id=${opt0}&type=${opt1}&page=0`)
                let data = JSON.parse(res)
                let comics = (data.list || []).map((e) => this.parseComic(e))
                return {
                    comics: comics,
                    maxPage: 1
                }
            }
        },
        /**
         * [Optional] load options dynamically. If `optionList` is provided, this will be ignored.
         * @param category {string}
         * @param param {string?}
         * @return {Promise<{options: string[], label?: string}[]>} - return a list of option group, each group contains a list of options
         */
        optionLoader: async (category, param) => {
            if (category !== "每週必看") {
                return [
                    {
                        label: "排序",
                        // For a single option, use `-` to separate the value and text, left for value, right for text
                        options: [
                            "mr-最新",
                            "mv-總排行",
                            "mv_m-月排行",
                            "mv_w-周排行",
                            "mv_t-日排行",
                            "mp-最多圖片",
                            "tf-最多喜歡",
                        ],
                    }
                ]
            } else {
                let res = await this.get(`${this.baseUrl}/week`)
                let data = JSON.parse(res)
                let options = []
                for (let e of (data["categories"] || [])) {
                    options.push(`${e["id"]}-${e["time"]}`)
                }
                return [
                    {
                        label: "時間",
                        options: options,
                    },
                    {
                        label: "類型",
                        options: [
                          "manga-日漫",
                          "hanman-韓漫",
                          "another-其他",
                        ]
                    }
                ]
            }
        },
        ranking: {
            // For a single option, use `-` to separate the value and text, left for value, right for text
            options: [
                "mv-總排行",
                "mv_m-月排行",
                "mv_w-周排行",
                "mv_t-日排行",
            ],
            /**
             * load ranking comics
             * @param option {string} - option from optionList
             * @param page {number} - page number
             * @returns {Promise<{comics: Comic[], maxPage: number}>}
             */
            load: async (option, page) => {
                return this.categoryComics.load("總排行", "0", [option], page)
            }
        }
    }

    /// search related
    search = {
        /**
         * load search result
         * @param keyword {string}
         * @param options {(string | null)[]} - options from optionList
         * @param page {number}
         * @returns {Promise<{comics: Comic[], maxPage: number}>}
         */
        load: async (keyword, options, page) => {
            if (!keyword || !keyword.trim()) {
                return { comics: [], maxPage: 1 }
            }
            let trimmed = keyword.trim()
            let encoded = encodeURIComponent(trimmed).replace(/%20/g, '+')
            let order = (options && options[0]) ? options[0] : "mr"
            let url = `${this.baseUrl}/search?search_query=${encoded}&o=${order}`
            if(page > 1) {
                url += `&page=${page}`
            }
            let res = await this.get(url)
            let data = JSON.parse(res)
            let total = Number(data.total) || 0
            let calculatedMax = Math.ceil(total / 80)
            let maxPage = !isNaN(calculatedMax) && calculatedMax > 0 ? calculatedMax : 1
            let comics = (data.content || []).map((e) => this.parseComic(e))
            return {
                comics: comics,
                maxPage: maxPage
            }
        },

        // provide options for search
        optionList: [
            {
                type: "select",
                // For a single option, use `-` to separate the value and text, left for value, right for text
                options: [
                    "mr-最新",
                    "mv-總排行",
                    "mv_m-月排行",
                    "mv_w-周排行",
                    "mv_t-日排行",
                    "mp-最多圖片",
                    "tf-最多喜歡",
                ],
                // option label
                label: "排序",
            }
        ],
    }

    // favorite related
    favorites = {
        multiFolder: true,
        /**
         * add or delete favorite.
         * throw `Login expired` to indicate login expired, App will automatically re-login and re-add/delete favorite
         * @param comicId {string}
         * @param folderId {string}
         * @param isAdding {boolean} - true for add, false for delete
         * @param favoriteId {string?} - [Comic.favoriteId]
         * @returns {Promise<any>} - return any value to indicate success
         */
        addOrDelFavorite: async (comicId, folderId, isAdding, favoriteId) => {
            if (comicId.startsWith('jm')) {
                comicId = comicId.substring(2)
            }
            if (isAdding) {
                await this.post(`${this.baseUrl}/favorite`, `aid=${comicId}`)
                await this.post(`${this.baseUrl}/favorite_folder`, `type=move&folder_id=${folderId}&aid=${comicId}`)
            } else {
                await this.post(`${this.baseUrl}/favorite`, `aid=${comicId}`)
            }
        },
        /**
         * load favorite folders.
         * throw `Login expired` to indicate login expired, App will automatically re-login retry.
         * if comicId is not null, return favorite folders which contains the comic.
         * @param comicId {string?}
         * @returns {Promise<{folders: {[p: string]: string}, favorited: string[]}>} - `folders` is a map of folder id to folder name, `favorited` is a list of folder id which contains the comic
         */
        loadFolders: async (comicId) => {
            let res = await this.get(`${this.baseUrl}/favorite`)
            let folders = {
                "0": this.translate("All")
            }
            let json = JSON.parse(res)
            for (let e of (json.folder_list || [])) {
                folders[e.FID.toString()] = e.name
            }
            return {
                folders: folders,
                favorited: []
            }
        },
        /**
         * add a folder
         * @param name {string}
         * @returns {Promise<any>} - return any value to indicate success
         */
        addFolder: async (name) => {
            await this.post(`${this.baseUrl}/favorite_folder`, `type=add&folder_name=${encodeURIComponent(name)}`)
        },
        /**
         * delete a folder
         * @param folderId {string}
         * @returns {Promise<void>} - return any value to indicate success
         */
        deleteFolder: async (folderId) => {
            await this.post(`${this.baseUrl}/favorite_folder`, `type=del&folder_id=${folderId}`)
        },
        /**
         * load comics in a folder
         * throw `Login expired` to indicate login expired, App will automatically re-login retry.
         * @param page {number}
         * @param folder {string?} - folder id, null for non-multi-folder
         * @returns {Promise<{comics: Comic[], maxPage: number}>}
         */
        loadComics: async (page, folder) => {
            let order = this.loadSetting('favoriteOrder') || 'mr'
            let folderParam = folder ? `&folder_id=${folder}` : ''
            let res = await this.get(`${this.baseUrl}/favorite?page=${page}&o=${order}${folderParam}`)
            let json = JSON.parse(res)
            let total = Number(json.total) || 0
            let calculatedMax = Math.ceil(total / 20)
            let maxPage = !isNaN(calculatedMax) && calculatedMax > 0 ? calculatedMax : 1
            let comics = (json.list || []).map((e) => this.parseComic(e))
            return {
                comics: comics,
                maxPage: maxPage
            }
        },
        singleFolderForSingleComic: true,
    }

    /// single comic related
    comic = {
        /**
         * load comic info
         * @param id {string}
         * @returns {Promise<ComicDetails>}
         */
        loadInfo: async (id) => {
            if (id.startsWith('jm')) {
                id = id.substring(2)
            }
            let res = await this.get(`${this.baseUrl}/album?id=${id}`);
            let data = JSON.parse(res)
            let author = Array.isArray(data.author) ? data.author : (data.author ? [data.author] : [])
            let works = Array.isArray(data.works) ? data.works : (data.works ? [data.works] : [])
            let actors = Array.isArray(data.actors) ? data.actors : (data.actors ? [data.actors] : [])
            let chapters = new Map()
            let series = (data.series ?? []).sort((a, b) => a.sort - b.sort)
            for(let e of series) {
                let title = e.name ?? ''
                title = title.trim()
                if(title.length === 0) {
                    title = `第${e["sort"]}話`
                }
                let chapterId = e.id.toString()
                chapters.set(chapterId, title)
            }
            if(chapters.size === 0) {
                chapters.set(id, '第1話')
            }
            let tags = Array.isArray(data.tags) ? data.tags : (data.tags ? [data.tags] : [])
            let related = (data["related_list"] || []).map((e) => new Comic({
                id: e.id.toString(),
                title: e.name,
                subtitle: e.author ?? "",
                cover: this.getCoverUrl(e.id),
                description: e.description ?? ""
            }))
            let updateTimeStamp = Number(data["addtime"]);
            let updateDate = "";
            if (!isNaN(updateTimeStamp) && updateTimeStamp > 0) {
                let date = new Date(updateTimeStamp * 1000)
                updateDate = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
            }
            return new ComicDetails({
                title: data.name ?? "",
                cover: this.getCoverUrl(id),
                description: data.description ?? "",
                likesCount: Number(data.likes) || 0,
                chapters: chapters,
                tags: {
                    "Author": author,
                    "Tag": tags,
                    "Work": works,
                    "Actor": actors,
                    "View": data.total_views ? [data.total_views.toString()] : [],
                },
                recommend: related,
                isFavorite: data.is_favorite ?? false,
                isLiked: data.liked ?? false,
                updateTime: updateDate,
            })
        },
        /**
         * load images of a chapter
         * @param comicId {string}
         * @param epId {string?}
         * @returns {Promise<{images: string[]}>}
         */
        loadEp: async (comicId, epId) => {
            if (epId && epId.startsWith('jm')) {
                epId = epId.substring(2)
            }
            const primaryDomain = this.getCurrentDomain();
            const domains = [primaryDomain];
            for (let d of this.getAvailableDomains()) {
                if (d && !domains.includes(d)) {
                    domains.push(d);
                }
            }

            let lastErr = null;
            for (let i = 0; i < domains.length; i++) {
                const domain = domains[i];
                try {
                    // Request the specific domain without cross-domain failover inside request(),
                    // because we explicitly fail over here when a route returns empty images:[].
                    let res = await this.request('GET', `https://${domain}/chapter?id=${epId}`, null, false);
                    let data = JSON.parse(res);
                    if (Array.isArray(data.images) && data.images.length > 0) {
                        if (i > 0) {
                            this.applySelectedDomain(domain, false);
                        }
                        let images = data.images.map((e) => this.getImageUrl(epId, e));
                        return {
                            images: images
                        };
                    }
                } catch (err) {
                    if (err === 'Login expired') throw err;
                    lastErr = err;
                }
            }

            throw lastErr
                ? String(lastErr)
                : '该章节暂无图片或当前线路返回空章节，请在源设置中点击「测试并优选线路」切换健康线路';
        },
        /**
         * [Optional] provide configs for an image loading
         * @param url
         * @param comicId
         * @param epId
         * @returns {{} | Promise<{}>}
         */
        onImageLoad: (url, comicId, epId) => {
            const scrambleId = 220980

            let fileName = url.substring(url.lastIndexOf('/') + 1).split('?')[0];
            let dotIndex = fileName.lastIndexOf('.');
            let pictureName = dotIndex !== -1 ? fileName.substring(0, dotIndex) : fileName;

            let numericEpId = Number(epId && epId.toString().startsWith('jm') ? epId.toString().substring(2) : epId);
            let num = 0
            if (numericEpId < scrambleId) {
                num = 0
            } else if (numericEpId < 268850) {
                num = 10
            } else if (numericEpId > 421926) {
                let str = numericEpId.toString() + pictureName
                let bytes = Convert.encodeUtf8(str)
                let hash = Convert.md5(bytes)
                let hashStr = Convert.hexEncode(hash)
                let charCode = hashStr.charCodeAt(hashStr.length - 1)
                let remainder = charCode % 8
                num = remainder * 2 + 2
            } else {
                let str = numericEpId.toString() + pictureName
                let bytes = Convert.encodeUtf8(str)
                let hash = Convert.md5(bytes)
                let hashStr = Convert.hexEncode(hash)
                let charCode = hashStr.charCodeAt(hashStr.length - 1)
                let remainder = charCode % 10
                num = remainder * 2 + 2
            }

            const result = {
                headers: this.getImgHeaders(),
            }

            // gif 图片不需要修改
            if (num > 1 && !url.toLowerCase().endsWith(".gif")) {
                result.modifyImage = `
                    let modifyImage = (image) => {
                        const num = ${num}
                        let blockSize = Math.floor(image.height / num)
                        let remainder = image.height % num
                        let blocks = []
                        for(let i = 0; i < num; i++) {
                            let start = i * blockSize
                            let end = start + blockSize + (i !== num - 1 ? 0 : remainder)
                            blocks.push({
                                start: start,
                                end: end
                            })
                        }
                        let res = Image.empty(image.width, image.height)
                        let y = 0
                        for(let i = blocks.length - 1; i >= 0; i--) {
                            let block = blocks[i]
                            let currentHeight = block.end - block.start
                            res.fillImageRangeAt(0, y, image, 0, block.start, image.width, currentHeight)
                            y += currentHeight
                        }
                        return res
                    }
                `
            }

            return result
        },
        /**
         * [Optional] provide configs for a thumbnail loading
         * @param url {string}
         * @returns {{}}
         */
        onThumbnailLoad: (url) => {
            return {
                headers: this.getImgHeaders()
            }
        },
        /**
         * [Optional] like or unlike a comic
         * @param id {string}
         * @param isLike {boolean} - true for like, false for unlike
         * @returns {Promise<void>}
         */
        likeComic: async (id, isLike) => {
            if (id.startsWith('jm')) {
                id = id.substring(2)
            }
            let res = await this.post(`${this.baseUrl}/like`, `id=${id}`)
            let json = JSON.parse(res)
            if (json.code !== 200 || json.status === 'error') {
                throw json.msg ?? 'Failed to like/unlike comic'
            }
            return "ok"
        },
        /**
         * [Optional] load comments
         * @param comicId {string}
         * @param subId {string?} - ComicDetails.subId
         * @param page {number}
         * @param replyTo {string?} - commentId to reply, not null when reply to a comment
         * @returns {Promise<{comments: Comment[], maxPage: number?}>}
         */
        loadComments: async (comicId, subId, page, replyTo) => {
            if (comicId.startsWith('jm')) {
                comicId = comicId.substring(2)
            }
            let res = await this.get(`${this.baseUrl}/forum?mode=manhua&aid=${comicId}&page=${page}`)
            let json = JSON.parse(res)
            const pageSize = 6
            let total = Number(json.total) || 0
            let calculatedMax = Math.ceil(total / pageSize)
            let maxPage = !isNaN(calculatedMax) && calculatedMax > 0 ? calculatedMax : 1
            return {
                comments: (json.list || []).map((e) => {
                    let cleanedContent = this.stripHtml(e.content) || e.content || ""
                    return new Comment({
                        avatar: this.getAvatarUrl(e.photo),
                        userName: e.username,
                        time: e.addtime,
                        content: cleanedContent,
                    })
                }),
                maxPage: maxPage
            }
        },
        /**
         * [Optional] send a comment, return any value to indicate success
         * @param comicId {string}
         * @param subId {string?} - ComicDetails.subId
         * @param content {string}
         * @param replyTo {string?} - commentId to reply, not null when reply to a comment
         * @returns {Promise<any>}
         */
        sendComment: async (comicId, subId, content, replyTo) => {
            if (comicId.startsWith('jm')) {
                comicId = comicId.substring(2)
            }
            let res = await this.post(`${this.baseUrl}/comment`, `aid=${comicId}&comment=${encodeURIComponent(content)}&status=undefined`)
            let json = JSON.parse(res)
            if (json.status === "fail") {
                throw json.msg ?? 'Failed to send comment'
            }
            return "ok"
        },
        // {string?} - regex string, used to identify comic id from user input
        idMatch: "^(\\d+|jm\\d+)$",
        /**
         * [Optional] Handle tag click event
         * @param namespace {string}
         * @param tag {string}
         * @returns {{action: string, keyword: string, param: string?}}
         */
        onClickTag: (namespace, tag) => {
            return {
                action: 'search',
                keyword: tag,
            }
        },
    }


    /*
    [Optional] settings related
    Use this.loadSetting to load setting
    ```
    let setting1Value = this.loadSetting('setting1')
    console.log(setting1Value)
    ```
     */
    get settings() {
        const domains = this.getAvailableDomains();
        let currentSetting = 'auto';
        let activeDomain = this.activeAutoDomain || domains[0];
        let overrideDomain = null;
        let overrideFor = null;

        try {
            currentSetting = this.loadSetting('apiDomain') || 'auto';
        } catch (e) {}
        try {
            overrideDomain = this.loadData('overrideDomain');
            overrideFor = this.loadData('overrideForSetting');
            activeDomain = this.getCurrentDomain();
        } catch (e) {}

        const hasManualOverride = Boolean(
            overrideDomain &&
            overrideFor === currentSetting &&
            domains.includes(overrideDomain)
        );

        const apiDomainOptions = [
            {
                value: 'auto',
                text: `${this.translate('Auto (Best Route)')} (${activeDomain})`,
            },
            ...domains.map((domain, idx) => {
                const value = String(idx + 1);
                let text = domain;
                if (hasManualOverride && currentSetting === value && overrideDomain !== domain) {
                    text = `${domain} → ${overrideDomain}`;
                }
                return {
                    value: value,
                    text: text,
                };
            }),
        ];

        return {
            testDomains: {
                title: "Test & Select Route",
                type: "callback",
                buttonText: "Test",
                callback: () => this.testApiDomains(true)
            },
            autoSelectDomainOnStart: {
                title: "Auto Select Best Route on Startup",
                type: "switch",
                default: true,
            },
            refreshDomains: {
                title: "Refresh Domain List",
                type: "callback",
                buttonText: "Refresh",
                callback: () => this.refreshApiDomains(true)
            },
            refreshDomainsOnStart: {
                title: "Refresh Domain List on Startup",
                type: "switch",
                default: true,
            },
            apiDomain: {
                title: "Api Domain",
                type: "select",
                options: apiDomainOptions,
                default: "auto",
            },
            imageStream: {
                title: "Image Stream",
                type: "select",
                options: [
                    {
                        value: '1',
                    },
                    {
                        value: '2',
                    },
                    {
                        value: '3',
                    },
                    {
                        value: '4',
                    },
                ],
                default: "1",
            },
            favoriteOrder: {
                title: "Favorite Order",
                type: "select",
                options: [
                    {
                        value: 'mr',
                        text: 'Add Time',
                    },
                    {
                        value: 'mp',
                        text: 'Update Time',
                    }
                ],
                default: 'mr'
            },
            dailyCheckInTask: {
                title: "Daily Check-in Task",
                type: "switch",
                default: false
            },
            dailyCheckIn: {
                title: "Manual Check-In",
                type: "callback",
                buttonText: "Check-In",
                callback: () => this.dailyCheckIn()
            },
        };
    }

    // [Optional] translations for the strings in this config
    translation = {
        'zh_CN': {
            'Test & Select Route': '测试并优选线路',
            'Test': '测速',
            'Auto Select Best Route on Startup': '启动时自动选择最优线路',
            'Auto (Best Route)': '自动优选',
            'Applied': '已应用',
            'Route Test Result': '线路测速结果',
            'Route test cancelled': '已取消线路测速',
            'Route': '线路',
            'Healthy': '正常',
            'Chapter Empty': '章节缺图(假活)',
            'Unstable': '不稳定',
            'Unavailable': '不可用',
            'Recommended': '推荐',
            'Current Route': '当前线路',
            'Close': '关闭',
            'Choose Route': '手动选择',
            'Apply Best': '应用最优',
            'Switched to': '已切换至',
            'Refresh Domain List': '刷新域名列表',
            'Refresh': '刷新',
            'Refresh Domain List on Startup': '启动时刷新域名列表',
            'Api Domain': 'Api域名',
            'Image Stream': '图片分流',
            'Favorite Order': '收藏夹排序',
            'Daily Check-in Task': '每日自动签到',
            'Manual Check-In': '手动签到',
            'Check-In': '签到',
            'Add Time': '添加时间',
            'Update Time': '更新时间',
            'All': '全部',
            'Author': '作者',
            'Tag': '标签',
            'Work': '作品',
            'Actor': '角色',
            'View': '浏览量',
        },
        'zh_TW': {
            'Test & Select Route': '測試並優選線路',
            'Test': '測速',
            'Auto Select Best Route on Startup': '啟動時自動選擇最優線路',
            'Auto (Best Route)': '自動優選',
            'Applied': '已套用',
            'Route Test Result': '線路測速結果',
            'Route test cancelled': '已取消線路測速',
            'Route': '線路',
            'Healthy': '正常',
            'Chapter Empty': '章節缺圖(假活)',
            'Unstable': '不穩定',
            'Unavailable': '不可用',
            'Recommended': '推薦',
            'Current Route': '當前線路',
            'Close': '關閉',
            'Choose Route': '手動選擇',
            'Apply Best': '套用最優',
            'Switched to': '已切換至',
            'Refresh Domain List': '刷新域名列表',
            'Refresh': '刷新',
            'Refresh Domain List on Startup': '啟動時刷新域名列表',
            'Api Domain': 'Api域名',
            'Image Stream': '圖片分流',
            'Favorite Order': '收藏夾排序',
            'Daily Check-in Task': '每日自動簽到',
            'Manual Check-In': '手動簽到',
            'Check-In': '簽到',
            'Add Time': '添加時間',
            'Update Time': '更新時間',
            'All': '全部',
            'Author': '作者',
            'Tag': '標籤',
            'Work': '作品',
            'Actor': '角色',
            'View': '瀏覽量',
        },
    }
}
